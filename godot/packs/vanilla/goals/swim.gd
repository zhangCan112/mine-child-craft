class_name Swim
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const SURFACE_SCAN := 8
const SURFACE_MARGIN := 1.0
const FLOOR_MARGIN := 0.5
const ARRIVE := 0.3
const PROBE := 0.75
const RETRIES := 4
const LEAP_NEAR := 1.5
const LEAP_CD := 100
const SINK := 0.1
const FLOP_DIST := 1.0
const LEAP_TICKS := 10

@export var speed_mult := 1.0
@export var leap := false
@export var bottom := false
@export var amphibious := false
@export var avoid_player := true
@export var is_target_goal := false

var _target := Vector3.ZERO
var _has_target := false
var _wander_left := 0
var _leap_left := 0
var _wet := false

func _init() -> void:
	controls = McGoal.MOVE

func _cell_fluid(p: Vector3) -> bool:
	var cell := Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid and st.def().light_emission == 0

func _water_surface(e: McEntity) -> float:
	var p := e.global_position
	var x := floori(p.x)
	var z := floori(p.z)
	for i in range(1, SURFACE_SCAN + 1):
		var cell := Vector3i(x, floori(p.y) + i, z)
		var st := Mc.world.get_block(cell)
		if st == null or st.def() == null or not st.def().is_fluid:
			return float(floori(p.y) + i)
	return float(floori(p.y) + SURFACE_SCAN)

func _floor_y(e: McEntity) -> float:
	var p := e.global_position
	var x := floori(p.x)
	var z := floori(p.z)
	for i in SURFACE_SCAN:
		var cell := Vector3i(x, floori(p.y) - i, z)
		var st := Mc.world.get_block(cell)
		if st == null or st.def() == null or not st.def().is_fluid:
			return float(cell.y + 1)
	return float(floori(p.y) - SURFACE_SCAN + 1)

func can_start(e: McEntity) -> bool:
	return e.def != null and (e.def.category == &"aquatic" or _cell_fluid(e.global_position))

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	_has_target = false
	_wander_left = 0
	if not is_equal_approx(speed_mult, 1.0):
		e.data[&"speed_mult"] = speed_mult
	else:
		e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"swim")

func stop(e: McEntity) -> void:
	e.data.erase("wish3d")
	e.data.erase("wish_y")
	e.data.erase("flop")
	e.data.erase(&"speed_mult")
	_has_target = false

func tick(e: McEntity) -> void:
	if not is_equal_approx(speed_mult, 1.0):
		e.data[&"speed_mult"] = speed_mult
	else:
		e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	var cd := int(e.data.get(&"cd_leap", 0))
	if cd > 0:
		e.data[&"cd_leap"] = cd - 1
	if bottom:
		e.data["wish_y"] = -SINK
	var p := e.global_position
	_wet = _cell_fluid(p)
	if amphibious:
		e.data["_dry"] = 0
		if not _wet:
			e.data.erase("wish3d")
			e.data.erase("wish_y")
			e.play_anim(&"idle")
			return
	elif e.def != null and e.def.category == &"aquatic":
		if _wet:
			e.data.erase("flop")
		else:
			e.data["flop"] = true
	if _leap_left > 0:
		_leap_left -= 1
		_write(e, Vector3.UP, p + Vector3.UP)
		return
	var t := e.target()
	if t != null and is_instance_valid(t):
		_steer(e, t.global_position + Vector3(0, 0.3, 0))
		return
	if avoid_player:
		var pl := Mc.game.player
		var bound := _RU.number(&"avoid_dist", 0.0)
		if pl != null and is_instance_valid(pl) and pl.health > 0.0 and bound > 0.0 \
				and p.distance_to(pl.global_position) <= bound:
			var away := p - pl.global_position
			away.y = 0.0
			if away.length() > 0.01 and (not _wet or _cell_fluid(p + away.normalized() * PROBE)):
				_write(e, away.normalized(), p + away)
				return
	_wander_left -= 1
	var surface := _water_surface(e)
	if _wander_left <= 0 or not _has_target or p.distance_to(_target) < ARRIVE:
		_pick(e, surface)
		_wander_left = int(_RU.number(&"wander_interval", 120.0))
	if not _has_target:
		e.data["wish3d"] = Vector3.ZERO
		return
	if leap and cd == 0 and p.y >= surface - LEAP_NEAR and _cell_fluid(p):
		e.launch(Vector3.UP * _RU.number(&"dolphin_leap_v", 0.0) * 20.0)
		e.data[&"cd_leap"] = LEAP_CD
		_leap_left = LEAP_TICKS
	_steer(e, _target)

func _steer(e: McEntity, goal: Vector3) -> void:
	var w: Vector3 = goal - e.global_position
	if w.length() < ARRIVE:
		e.data["wish3d"] = Vector3.ZERO
		return
	var dir := w.normalized()
	if _wet and not _cell_fluid(e.global_position + dir * PROBE):
		_has_target = false
		e.data["wish3d"] = Vector3.ZERO
		return
	_write(e, dir, goal)

func _write(e: McEntity, dir: Vector3, look: Vector3) -> void:
	e.data["wish3d"] = dir
	e.data["look_at"] = look

func _pick(e: McEntity, surface: float) -> void:
	var p := e.global_position
	var d := _RU.number(&"wander_dist", 10.0)
	var lo := _floor_y(e) + FLOOR_MARGIN
	if not _wet:
		d = minf(d, FLOP_DIST)
	for i in RETRIES:
		var dir := Vector3(e.rng.randf_range(-1.0, 1.0), e.rng.randf_range(-1.0, 1.0),
				e.rng.randf_range(-1.0, 1.0))
		if dir.length() < 0.01:
			continue
		var point := p + dir.normalized() * d * e.rng.randf()
		if leap:
			point.y = surface - SURFACE_MARGIN
		else:
			point.y = clampf(point.y, lo, maxf(surface - SURFACE_MARGIN, lo))
		if not _wet or _cell_fluid(point):
			_target = point
			_has_target = true
			return
		d *= 0.5
	_target = p
	_has_target = true
