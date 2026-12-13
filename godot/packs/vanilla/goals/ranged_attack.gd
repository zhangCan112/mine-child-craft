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

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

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
	return can_start(e)

func start(e: McEntity) -> void:
	e.data[&"cd_ranged_attack"] = _cooldown()
	e.play_anim(&"walk")
	_nav_active = false
	_repath_cd = 0
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav)

func stop(e: McEntity) -> void:
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)
	_nav_active = false
	_repath_cd = 0
	e.stop_nav()
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	e.data.erase("look_at")

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_ranged_attack", 0))
	if cd > 0:
		cd -= 1
		e.data[&"cd_ranged_attack"] = cd
	_repath_cd = maxi(0, _repath_cd - 1)
	var t := e.target()
	if t == null:
		return
	e.data["look_at"] = _aim(t)
	var eye := _eye_of(e)
	var to_t := t.global_position - eye
	var d := e.global_position.distance_to(t.global_position)
	var keep := _keep_dist()
	if d < _melee_dist():
		if cd == 0:
			t.damage(_RU.entry(&"mob_attack", e.def.id, 0.0), {"kind": &"attack", "attacker": e})
			e.data[&"cd_ranged_attack"] = _melee_cooldown(e)
			e.play_anim(&"attack")
		return
	if projectile == &"minecraft:llama_spit" and d < min_dist:
		if _nav_active:
			_nav_active = false
			e.stop_nav()
	elif d < keep:
		if not _nav_active and _repath_cd == 0:
			var dir := Vector3(-to_t.x, 0, -to_t.z).normalized().rotated(Vector3.UP, float(_flee_rot) * 0.25 * PI)
			var target := e.global_position + dir * 4.0
			_nav_cell = Vector3i(floori(target.x), 0, floori(target.z))
			_nav_active = true
			_repath_cd = 10
			e.nav_to(target)
	elif d <= keep + hold_pad:
		if _nav_active:
			_nav_active = false
			e.stop_nav()
	else:
		_nav_to_cell(e, t.global_position)
	if cd == 0 and not (projectile == &"minecraft:llama_spit" and d < min_dist):
		_shoot(e, eye, (_eye_of(t) - eye).normalized())
		e.data[&"cd_ranged_attack"] = _cooldown()

func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell or (not _nav_active and _repath_cd == 0):
		_nav_cell = cell
		_nav_active = true
		_repath_cd = 5
		e.nav_to(target)

func _on_nav(reached: bool) -> void:
	_nav_active = false
	if not reached:
		_flee_rot += 1
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)

func _shoot(e: McEntity, eye: Vector3, dir: Vector3) -> void:
	var extra := {}
	var sp := speed
	var dmg := _dmg(e)
	if projectile == &"minecraft:splash_potion":
		sp = _RU.number(&"potion_speed", speed)
		dmg = _RU.number(&"potion_damage", damage)
		extra = {"splash_radius": _RU.number(&"potion_splash_radius", 0.0)}
	elif projectile == &"minecraft:llama_spit":
		sp = _RU.number(&"spit_speed", speed)
		dmg = _RU.number(&"spit_damage", damage)
	else:
		if sp <= 0.0:
			sp = _RU.number(&"arrow_speed", 0.0)
	var payload := {"owner": e, "damage": dmg}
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

func _cooldown() -> int:
	if projectile == &"minecraft:splash_potion":
		return int(_RU.number(&"witch_throw_cooldown", float(cooldown)))
	if projectile == &"minecraft:llama_spit":
		return int(_RU.number(&"spit_cooldown", float(cooldown)))
	return int(_RU.number(&"ranged_cooldown", float(cooldown)))

func _melee_dist() -> float:
	return _RU.number(&"skeleton_melee_dist", 0.0)

func _melee_cooldown(e: McEntity) -> int:
	var s := _RU.entry(&"mob_attack_speed", e.def.id, 1.0)
	if s <= 0.0:
		s = 1.0
	return int(20.0 / s)

func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
