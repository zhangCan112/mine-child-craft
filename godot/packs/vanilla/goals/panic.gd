class_name Panic
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const FLEE_DIST := 8.0

@export var trigger: StringName = &"hurt"
@export var speed_mult := 1.0
@export var is_target_goal := false
@export var ink := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _flee_rot := 0
var _flee_target := Vector3.ZERO
var _last_pos := Vector3.ZERO
var _stall := 0
var _hp_at_ink := -1.0
var _ticks_left := 0
var _last_hp := -1.0
var _last_panic_until := 0

func _init() -> void:
	controls = McGoal.MOVE

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _duration() -> int:
	var dur := int(_RU.number(&"panic_duration_ticks", 100.0))
	return 100 if dur <= 0 else dur

func _refresh_left(e: McEntity) -> void:
	_ticks_left = _duration()
	_last_hp = e.health
	_last_panic_until = int(e.data.get("panic_until", 0))

func _source(e: McEntity) -> Node3D:
	if trigger == &"player_near":
		var p := _player()
		if p == null:
			return null
		if e.global_position.distance_to(p.global_position) > _RU.number(&"avoid_dist", 0.0):
			return null
		if not e.can_see(p.global_position + Vector3(0, 1.0, 0)):
			return null
		return p
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null

func _hurt_expired(e: McEntity) -> bool:
	if trigger == &"ink" or trigger == &"player_near":
		return false
	if not e.data.has("panic_until"):
		return false
	if Mc.clock == null:
		return false
	return int(Mc.clock.tick_count) > int(e.data["panic_until"])

func can_start(e: McEntity) -> bool:
	if ink and _hp_at_ink >= 0.0 and e.health >= _hp_at_ink:
		return false
	if _hurt_expired(e):
		e.data.erase("panic_until")
		return false
	return _source(e) != null and e.health > 0.0

func can_continue(e: McEntity) -> bool:
	if ink:
		return _source(e) != null and int(e.data.get("ink", 0)) > 0
	if trigger == &"player_near":
		return can_start(e)
	if _hurt_expired(e):
		e.data.erase("panic_until")
		return false
	if _ticks_left <= 0:
		return false
	return _source(e) != null and e.health > 0.0

func start(e: McEntity) -> void:
	var rule_key := &"avoid_speed_mult" if trigger == &"player_near" else &"panic_speed_mult"
	if ink:
		e.data["ink"] = int(_RU.number(&"squid_ink_ticks", 0.0))
		_hp_at_ink = e.health
		var flee := _RU.number(&"squid_flee_mult", 1.0)
		if flee > 0.0:
			e.data[&"speed_mult"] = flee
			e.play_anim(&"walk")
			return
	if trigger != &"player_near":
		_refresh_left(e)
	e.data[&"speed_mult"] = _RU.number(rule_key, speed_mult)
	e.play_anim(&"walk")
	_ensure_nav(e)

func _ensure_nav(e: McEntity) -> void:
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	e.data.erase("ink")
	e.data.erase("wish3d")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	_flee_target = Vector3.ZERO
	_stall = 0
	_ticks_left = 0
	_last_hp = -1.0
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)

func tick(e: McEntity) -> void:
	if ink:
		e.data["ink"] = maxi(0, int(e.data.get("ink", 0)) - 1)
	var s := _source(e)
	if s == null:
		return
	if ink:
		var away := e.global_position - s.global_position
		away.y = 0.0
		if away.length() > 0.01:
			var dir := away.normalized()
			e.data["wish3d"] = dir
			e.data["look_at"] = e.global_position + dir
		return
	if trigger != &"player_near":
		if _ticks_left > 0:
			_ticks_left -= 1
		if e.health < _last_hp - 0.001:
			_last_hp = e.health
			_ticks_left = _duration()
		var pu := int(e.data.get("panic_until", 0))
		if pu != _last_panic_until:
			_last_panic_until = pu
			_ticks_left = maxi(_ticks_left, _duration())
		if _ticks_left <= 0:
			e.data.erase("hurt_by")
			e.data.erase("panic_until")
			return
	_ensure_nav(e)
	_stall += 1
	if _stall >= 10:
		if e.global_position.distance_to(_last_pos) < 1.0:
			_flee_rot += 1
			_flee_target = Vector3.ZERO
		_last_pos = e.global_position
		_stall = 0
	if _flee_target == Vector3.ZERO:
		_flee_target = _pick_target(e, s)
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	var cell := Vector3i(floori(_flee_target.x), 0, floori(_flee_target.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(_flee_target)

func _pick_target(e: McEntity, s: Node3D) -> Vector3:
	var away := e.global_position - s.global_position
	away.y = 0
	if away.length() < 0.01:
		away = Vector3(1, 0, 0)
	var base := away.normalized()
	for k in range(8):
		var dir := base.rotated(Vector3.UP, float(_flee_rot + k) * 0.25 * PI)
		var dist := FLEE_DIST
		while dist >= FLEE_DIST * 0.5:
			var target := e.global_position + dir * dist
			var cell := Vector3i(floori(target.x), 0, floori(target.z))
			if Mc.world.is_loaded(Mc.world.chunk_of(cell)):
				return target
			dist -= 1.0
	return e.global_position

func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
	_flee_target = Vector3.ZERO
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
