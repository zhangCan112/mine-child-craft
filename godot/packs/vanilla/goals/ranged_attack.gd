class_name RangedAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var projectile: StringName = &"minecraft:arrow"
@export var min_dist := 10.0
@export var keep_dist := 0.0
@export var cooldown := 60
@export var speed := 0.0
@export var damage := 0.0
@export var eye_ratio := 0.85
@export var hold_pad := 1.0

@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _flee_rot := 0
var _nav_active := false
var _repath_cd := 0
var _unseen_ticks := 0
var _last_seen := Vector3.ZERO
var _strafe_dir := 1
var _strafe_cd := 0

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _is_arrow() -> bool:
	return projectile != &"minecraft:llama_spit" and projectile != &"minecraft:splash_potion"

func _skip_melee() -> bool:
	return projectile == &"minecraft:llama_spit" or projectile == &"minecraft:splash_potion"

func can_start(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not _alive(t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	if d > e.def.follow_range or not e.can_see(_aim(t)):
		return false
	return true

func _aim(t: Node3D) -> Vector3:
	return _eye_of(t)

func _eye_of(t: Node3D) -> Vector3:
	if t is McEntity:
		return t.global_position + Vector3(0, (t as McEntity).def.hitbox.y * eye_ratio, 0)
	if t is McPlayer:
		var h := _RU.number(&"eye_height_stand", 1.0)
		return t.global_position + Vector3(0, h, 0)
	return t.global_position

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not _alive(t):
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

func start(e: McEntity) -> void:
	e.data[&"cd_ranged_attack"] = _cooldown(e)
	e.play_anim(&"walk")
	_nav_active = false
	_repath_cd = 0
	_strafe_cd = 0
	_unseen_ticks = 0
	var t := e.target()
	_last_seen = t.global_position if t != null and is_instance_valid(t) else e.global_position
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if _is_arrow():
		e.data["aiming"] = true
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav)

func stop(e: McEntity) -> void:
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)
	_nav_active = false
	_repath_cd = 0
	_unseen_ticks = 0
	e.stop_nav()
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	e.data.erase("look_at")
	e.data.erase("aiming")

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_ranged_attack", 0))
	if cd > 0:
		cd -= 1
		e.data[&"cd_ranged_attack"] = cd
	_repath_cd = maxi(0, _repath_cd - 1)
	if _strafe_cd > 0:
		_strafe_cd -= 1
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return
	e.data["look_at"] = _aim(t)
	if _is_arrow():
		e.data["aiming"] = true
	var eye := _eye_of(e)
	var to_t := t.global_position - eye
	var d := e.global_position.distance_to(t.global_position)
	var keep := _keep_dist()
	if not _skip_melee() and d < _melee_dist():
		if cd == 0:
			t.damage(_RU.entry(&"mob_attack", e.def.id, 0.0), {"kind": &"attack", "attacker": e})
			e.data[&"cd_ranged_attack"] = _melee_cooldown(e)
			e.play_anim(&"attack")
		return
	if d < keep:
		if _repath_cd == 0:
			var dir := Vector3(-to_t.x, 0, -to_t.z).normalized().rotated(Vector3.UP, float(_flee_rot) * 0.25 * PI)
			var target := e.global_position + dir * 4.0
			_nav_cell = Vector3i(floori(target.x), 0, floori(target.z))
			_nav_active = true
			_repath_cd = 10
			e.nav_to(target)
	elif d <= keep + hold_pad:
		if _is_arrow():
			if _strafe_cd == 0:
				_strafe_dir = -_strafe_dir
				_strafe_cd = 40
				var perp := Vector3(to_t.z, 0, -to_t.x).normalized() * float(_strafe_dir)
				_nav_to_cell(e, e.global_position + perp * 1.5)
		elif _nav_active:
			_nav_active = false
			e.stop_nav()
	else:
		var chase := t.global_position
		if _unseen_ticks > 0 and _last_seen != Vector3.ZERO:
			chase = _last_seen
		_nav_to_cell(e, chase)
	if cd == 0:
		var aim := t.global_position + Vector3(0, 1.0, 0) if t is McPlayer else _eye_of(t)
		var shoot_dir := (aim - eye).normalized()
		var g := _RU.number(&"projectile_gravity", 0.0)
		var sp := _launch_speed()
		if g > 0.0 and sp > 0.0:
			var dh := Vector3(aim.x - eye.x, 0, aim.z - eye.z).length()
			if dh > 1.0:
				var t_fly := dh / (sp / 20.0)
				shoot_dir = (aim - eye + Vector3(0, 0.5 * g * t_fly * t_fly, 0)).normalized()
		_shoot(e, eye, shoot_dir)
		e.data[&"cd_ranged_attack"] = _cooldown(e)

func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if (_repath_cd == 0 and (cell != _nav_cell or not _nav_active)) or (_nav_active and cell != _nav_cell):
		_nav_cell = cell
		_nav_active = true
		_repath_cd = 5
		e.nav_to(target)

func _on_nav(reached: bool) -> void:
	_nav_active = false
	if not reached:
		_flee_rot += 1
		_repath_cd = 15
	else:
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)

func _launch_speed() -> float:
	if projectile == &"minecraft:splash_potion":
		return _RU.number(&"potion_speed", speed)
	if projectile == &"minecraft:llama_spit":
		return _RU.number(&"spit_speed", speed)
	if speed > 0.0:
		return speed
	return _RU.number(&"arrow_speed", 0.0)

func _shoot(e: McEntity, eye: Vector3, dir: Vector3) -> void:
	var extra := {}
	var sp := _launch_speed()
	var dmg := _dmg(e)
	if projectile == &"minecraft:splash_potion":
		dmg = _RU.number(&"potion_damage", damage)
		extra = {"splash_radius": _RU.number(&"potion_splash_radius", 0.0)}
	elif projectile == &"minecraft:llama_spit":
		dmg = _RU.number(&"spit_damage", damage)
		extra = {"no_stick": true}
	var payload := {"owner": e, "damage": dmg}
	if e.data.get("proj_effects") is Array:
		payload["effects"] = (e.data["proj_effects"] as Array).duplicate(true)
	payload.merge(extra, true)
	var p := Mc.entities.spawn(projectile, eye + dir * 0.5, payload)
	if p != null:
		p.launch(dir * sp)
		e.play_anim(&"attack")

func _dmg(e: McEntity) -> float:
	if damage > 0.0:
		return damage
	var t: Variant = _RU.value(&"arrow_damage", [0.0, 0.0])
	if t is Array and (t as Array).size() == 2:
		return e.rng.randf_range(float((t as Array)[0]), float((t as Array)[1]))
	return 0.0

func _keep_dist() -> float:
	if keep_dist > 0.0:
		return keep_dist
	return _RU.number(&"ranged_keep_dist", min_dist)

func _cooldown(e: McEntity) -> int:
	var base := int(_RU.number(&"ranged_cooldown", float(cooldown)))
	if projectile == &"minecraft:splash_potion":
		base = int(_RU.number(&"witch_throw_cooldown", float(cooldown)))
	elif projectile == &"minecraft:llama_spit":
		base = int(_RU.number(&"spit_cooldown", float(cooldown)))
	elif cooldown != 60 and cooldown > 0:
		base = cooldown
	return _RU.scale_ticks(base, e)

func _melee_dist() -> float:
	return _RU.number(&"skeleton_melee_dist", 0.0)

func _melee_cooldown(e: McEntity) -> int:
	var s := _RU.entry(&"mob_attack_speed", e.def.id, 1.0)
	if s <= 0.0:
		s = 1.0
	return _RU.scale_ticks(int(20.0 / s), e)

func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
