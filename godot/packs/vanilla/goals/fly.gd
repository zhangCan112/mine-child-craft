class_name Fly
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const ORBIT_MIN := 8.0
const ORBIT_MAX := 12.0
const DIVE_DIST := 12.0
const RISE_H := 8.0
const ORBIT_H := 8.0
const ORBIT_SPIN := TAU / 80.0
const DIVE_MAX_TICKS := 60
const WANDER_GROUND_MIN := 2.0
const WANDER_GROUND_MAX := 8.0
const WANDER_PROBE := 12

@export var speed_mult := 1.0
@export var wander_mode := false
@export var ground_min := WANDER_GROUND_MIN
@export var ground_max := WANDER_GROUND_MAX
@export var is_target_goal := false

var _angle := 0.0
var _wander_left := 0
var _dive_ticks := 0

func _init() -> void:
	controls = McGoal.MOVE

func can_start(e: McEntity) -> bool:
	return e.def != null and e.def.physics_kind == &"flyer"

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	_angle = e.rng.randf() * TAU
	_wander_left = 0
	_dive_ticks = 0
	e.data[&"speed_mult"] = speed_mult
	e.play_anim(&"fly")

func stop(e: McEntity) -> void:
	e.data.erase("wish3d")
	e.data.erase("look_at")
	e.data.erase("diving")
	e.data.erase(&"speed_mult")

func tick(e: McEntity) -> void:
	if wander_mode:
		_tick_wander(e)
		return
	var cd := int(e.data.get(&"dive_cd", 0))
	if cd > 0:
		e.data[&"dive_cd"] = cd - 1
	var t := e.target()
	var center := e.global_position
	var has_t := t != null and is_instance_valid(t)
	if has_t:
		center = t.global_position
	var d := e.global_position.distance_to(center) if has_t else INF
	if int(e.data.get(&"dive_cd", 0)) > 0:
		e.data.erase("diving")
		_dive_ticks = 0
		e.data[&"speed_mult"] = speed_mult
		e.data["wish3d"] = (_orbit_point(center) + Vector3(0, RISE_H, 0) - e.global_position).normalized()
		return
	if has_t and d <= DIVE_DIST:
		_dive_ticks += 1
		var aim := center + Vector3(0, 1.0, 0)
		e.data["diving"] = true
		e.data[&"speed_mult"] = _RU.number(&"phantom_dive_speed_mult", 1.0)
		e.data["wish3d"] = (aim - e.global_position).normalized()
		e.data["look_at"] = aim
		if _dive_ticks > DIVE_MAX_TICKS or e.is_on_wall():
			e.data.erase("diving")
			_dive_ticks = 0
			e.data[&"dive_cd"] = int(_RU.number(&"phantom_dive_cooldown", 40.0))
		return
	e.data.erase("diving")
	_dive_ticks = 0
	e.data[&"speed_mult"] = speed_mult
	var toward := _orbit_point(center) - e.global_position
	if toward.length() < 0.01:
		e.data["wish3d"] = Vector3.ZERO
		return
	var dir := toward.normalized()
	e.data["wish3d"] = dir
	e.data["look_at"] = e.global_position + dir

func _orbit_point(center: Vector3) -> Vector3:
	_angle += ORBIT_SPIN
	var radius := (ORBIT_MIN + ORBIT_MAX) * 0.5
	return center + Vector3(cos(_angle) * radius, ORBIT_H, sin(_angle) * radius)

func _tick_wander(e: McEntity) -> void:
	_wander_left -= 1
	if e.is_on_wall():
		_wander_left = 0
	if _wander_left <= 0:
		_wander_left = int(_RU.number(&"wander_interval", 120.0))
		var d := _RU.number(&"wander_dist", 10.0)
		var dir := Vector3(e.rng.randf_range(-1.0, 1.0), e.rng.randf_range(-1.0, 1.0),
				e.rng.randf_range(-1.0, 1.0))
		if dir.length() < 0.01:
			dir = Vector3.UP
		var point := e.global_position + dir.normalized() * d * e.rng.randf()
		var ground := _ground_y(e)
		point.y = clampf(point.y, ground + ground_min, ground + ground_max)
		var w := point - e.global_position
		if w.length() > 0.01:
			e.data["wish3d"] = w.normalized()
			e.data["look_at"] = point
	e.data[&"speed_mult"] = speed_mult

func _ground_y(e: McEntity) -> float:
	var p := e.global_position
	var x := floori(p.x)
	var z := floori(p.z)
	for dy in WANDER_PROBE:
		var cell := Vector3i(x, floori(p.y) - dy, z)
		var st := Mc.world.get_block(cell)
		if st != null and not st.is_air():
			return float(cell.y + 1)
	return p.y
