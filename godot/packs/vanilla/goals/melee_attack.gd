class_name MeleeAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var speed_mult := 1.0
@export var angry_gate := false
@export var dive_gate := false
@export var die_on_hit := false
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _nav_active := false
var _repath_cd := 0

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func can_start(e: McEntity) -> bool:
	_sync_controls(e)
	if angry_gate and not bool(e.data.get("angry", false)):
		return false
	if dive_gate and not bool(e.data.get("diving", false)):
		return false
	var t := e.target()
	if t == null or not _alive(t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	if d > e.def.follow_range or not e.can_see(_aim(t)):
		return false
	return true

func _aim(t: Node3D) -> Vector3:
	if t is McEntity:
		return t.global_position + Vector3(0, (t as McEntity).def.hitbox.y * 0.6, 0)
	if t is McPlayer:
		return t.global_position + Vector3(0, 1.0, 0)
	return t.global_position

func can_continue(e: McEntity) -> bool:
	_sync_controls(e)
	return can_start(e)

func _sync_controls(e: McEntity) -> void:
	var flyer := e.def != null and e.def.physics_kind == &"flyer"
	controls = McGoal.LOOK if flyer else McGoal.MOVE | McGoal.LOOK

func start(e: McEntity) -> void:
	e.data[&"cd_melee_attack"] = 0
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	_nav_active = false
	_repath_cd = 0
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if not e.nav_finished.is_connected(_on_nav_done):
		e.nav_finished.connect(_on_nav_done)

func stop(e: McEntity) -> void:
	if e.nav_finished.is_connected(_on_nav_done):
		e.nav_finished.disconnect(_on_nav_done)
	_nav_active = false
	_repath_cd = 0
	e.stop_nav()
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	e.data.erase("look_at")

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_melee_attack", 0))
	if cd > 0:
		e.data[&"cd_melee_attack"] = cd - 1
	_repath_cd = maxi(0, _repath_cd - 1)
	var t := e.target()
	if t == null:
		return
	e.data["look_at"] = _aim(t)
	if e.def.physics_kind == &"flyer":
		var aim := _aim(t)
		e.data["wish3d"] = (aim - e.global_position).normalized()
		if bool(e.data.get("diving", false)):
			e.data[&"speed_mult"] = _RU.number(&"phantom_dive_speed_mult", 1.0)
		var d_fly := e.global_position.distance_to(aim)
		if d_fly <= maxf(_reach(e), 1.0) and cd == 0:
			var dmg_fly := _RU.entry(&"mob_attack", _atk_key(e), 0.0)
			t.damage(dmg_fly, {"kind": &"attack", "attacker": e})
			e.data[&"cd_melee_attack"] = _cooldown(e)
			if die_on_hit:
				e.damage(999.0, {"kind": &"attack", "attacker": e})
			e.data.erase("diving")
			e.data[&"dive_cd"] = int(_RU.number(&"phantom_dive_cooldown", 40.0))
		return
	var d := e.global_position.distance_to(t.global_position)
	if d <= _reach(e) and cd == 0:
		var dmg := _RU.entry(&"mob_attack", _atk_key(e), 0.0)
		t.damage(dmg, {"kind": &"attack", "attacker": e})
		e.data[&"cd_melee_attack"] = _cooldown(e)
		if die_on_hit:
			e.damage(999.0, {"kind": &"attack", "attacker": e})
	elif d > _reach(e):
		_nav_to_cell(e, t.global_position)

func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell or (not _nav_active and _repath_cd == 0):
		_nav_cell = cell
		_nav_active = true
		_repath_cd = 5
		e.nav_to(target)

func _on_nav_done(_reached: bool) -> void:
	_nav_active = false
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)

func _atk_key(e: McEntity) -> StringName:
	return e.def.id

func _reach(e: McEntity) -> float:
	var t := e.target()
	var pad := _RU.number(&"melee_reach_pad", 0.0)
	var mine := e.def.hitbox.x * 0.5
	var theirs := 0.3
	if t is McEntity:
		theirs = (t as McEntity).def.hitbox.x * 0.5
	elif t is McPlayer:
		theirs = 0.3
	return mine + theirs + pad

func _cooldown(e: McEntity) -> int:
	var speed := _RU.entry(&"mob_attack_speed", e.def.id, 1.0)
	if speed <= 0.0:
		speed = 1.0
	return int(20.0 / speed)

func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
