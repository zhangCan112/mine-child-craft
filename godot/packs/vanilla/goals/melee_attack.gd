class_name MeleeAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var speed_mult := 1.0
@export var angry_gate := false
@export var dive_gate := false:
	set(v):
		dive_gate = v
		if v:
			controls = McGoal.LOOK
@export var die_on_hit := false:
	set(v):
		die_on_hit = v
		if v:
			controls = McGoal.LOOK
@export var flyer_look_only := false:
	set(v):
		flyer_look_only = v
		if v:
			controls = McGoal.LOOK
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _nav_active := false
var _repath_cd := 0
var _unseen_ticks := 0
var _last_seen := Vector3.ZERO

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _is_owned_target(e: McEntity, t: Node3D) -> bool:
	if not bool(e.data.get("tamed", false)):
		return false
	var v: Variant = e.data.get("owner")
	var o: Node = null
	if v is int:
		var n: Variant = instance_from_id(int(v))
		if n is Node:
			o = n as Node
	elif v is Node:
		o = v as Node
	return o != null and t == o

func _fluid_at(p: Vector3) -> bool:
	var st := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z)))
	return st != null and st.def() != null and st.def().is_fluid and st.def().light_emission == 0

func _in_water(e: McEntity) -> bool:
	var p := e.global_position
	if _fluid_at(p):
		return true
	var st := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y + e.def.hitbox.y * 0.6), floori(p.z)))
	return st != null and st.def() != null and st.def().is_fluid and st.def().light_emission == 0

func can_start(e: McEntity) -> bool:
	_sync_controls(e)
	if angry_gate and not bool(e.data.get("angry", false)):
		return false
	if dive_gate and not bool(e.data.get("diving", false)):
		return false
	var t := e.target()
	if t == null or not _alive(t):
		return false
	if _is_owned_target(e, t):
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
	if angry_gate and not bool(e.data.get("angry", false)):
		return false
	if dive_gate and not bool(e.data.get("diving", false)):
		return false
	var t := e.target()
	if t == null or not _alive(t):
		return false
	if _is_owned_target(e, t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	if d > e.def.follow_range * 1.2:
		return false
	if e.can_see(_aim(t)):
		_unseen_ticks = 0
		_last_seen = t.global_position
	else:
		_unseen_ticks += 1
		if _unseen_ticks >= 40:
			return false
	return true

func _sync_controls(e: McEntity) -> void:
	var flyer := e.def != null and e.def.physics_kind == &"flyer"
	controls = McGoal.LOOK if flyer else McGoal.MOVE | McGoal.LOOK

func start(e: McEntity) -> void:
	e.data[&"cd_melee_attack"] = 0
	if not is_equal_approx(speed_mult, 1.0):
		e.data[&"speed_mult"] = speed_mult
	else:
		e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	_unseen_ticks = 0
	var t := e.target()
	_last_seen = t.global_position if t != null and is_instance_valid(t) else e.global_position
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
	_unseen_ticks = 0
	e.stop_nav()
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	e.data.erase("look_at")
	e.data.erase("wish3d")

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_melee_attack", 0))
	if cd > 0:
		e.data[&"cd_melee_attack"] = cd - 1
	_repath_cd = maxi(0, _repath_cd - 1)
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return
	e.data["look_at"] = _aim(t)
	if e.def.physics_kind == &"flyer":
		var aim := _aim(t)
		e.data["wish3d"] = (aim - e.global_position).normalized()
		if bool(e.data.get("diving", false)):
			e.data[&"speed_mult"] = _RU.number(&"phantom_dive_speed_mult", 1.0)
		var d_fly := e.global_position.distance_to(aim)
		if d_fly <= maxf(_reach(e), 1.0) and cd == 0:
			var dmg_fly := maxf(_RU.entry(&"mob_attack", _atk_key(e), 0.0) + _RU.damage_bonus(e), 0.0)
			t.damage(dmg_fly, {"kind": &"attack", "attacker": e})
			e.data[&"cd_melee_attack"] = _cooldown(e)
			e.data["_atk_anim"] = 8.0
			e.play_anim(&"attack")
			if die_on_hit:
				e.damage(999.0, {"kind": &"attack", "attacker": e})
			e.data.erase("diving")
			e.data[&"dive_cd"] = int(_RU.number(&"phantom_dive_cooldown", 40.0))
		return
	var d := e.global_position.distance_to(t.global_position)
	if _in_water(e):
		var wd := _aim(t) - e.global_position
		if wd.length() > 0.01:
			e.data["wish3d"] = wd.normalized()
	if d <= _reach(e) and cd == 0:
		var dmg := maxf(_RU.entry(&"mob_attack", _atk_key(e), 0.0) + _RU.damage_bonus(e), 0.0)
		t.damage(dmg, {"kind": &"attack", "attacker": e})
		e.data[&"cd_melee_attack"] = _cooldown(e)
		e.data["_atk_anim"] = 8.0
		e.play_anim(&"attack")
		if die_on_hit:
			e.damage(999.0, {"kind": &"attack", "attacker": e})
	elif d > _reach(e):
		var chase := t.global_position
		if _unseen_ticks > 0 and _last_seen != Vector3.ZERO:
			chase = _last_seen
		_nav_to_cell(e, chase)

func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if (_repath_cd == 0 and (cell != _nav_cell or not _nav_active)) or (_nav_active and cell != _nav_cell):
		_nav_cell = cell
		_nav_active = true
		_repath_cd = 5
		e.nav_to(target)

func _on_nav_done(reached: bool) -> void:
	_nav_active = false
	if not reached:
		_repath_cd = 20
	else:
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
	return _RU.scale_ticks(int(20.0 / speed), e)

func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
