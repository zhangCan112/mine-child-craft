class_name WitchCombat
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const POTION_ID := &"minecraft:splash_potion"
const DRINK_CD := 80
const HEAL_RATIO := 0.5
const KEEP_DIST := 8.0
const HOLD_DIST := 10.0
const SPEED_DIST := 11.0
const SLOW_DIST := 8.0
const WEAK_DIST := 3.0
const POISON_HP := 8.0

const POTION_SLOW := [{"id": "minecraft:slowness", "duration": 300, "amplifier": 0}]
const POTION_POISON := [{"id": "minecraft:poison", "duration": 200, "amplifier": 0}]
const POTION_WEAK := [{"id": "minecraft:weakness", "duration": 300, "amplifier": 0}]

@export var is_target_goal := false

var _drink_cd := 0
var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _nav_active := false
var _repath_cd := 0
var _unseen_ticks := 0
var _last_seen := Vector3.ZERO

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false

func _eye_of(t: Node3D) -> Vector3:
	if t is McEntity:
		return t.global_position + Vector3(0, (t as McEntity).def.hitbox.y * 0.85, 0)
	if t is McPlayer:
		return t.global_position + Vector3(0, _RU.number(&"eye_height_stand", 1.0), 0)
	return t.global_position

func can_start(e: McEntity) -> bool:
	var t := e.target()
	return t != null and _alive(t)

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not _alive(t):
		return false
	return e.global_position.distance_to(t.global_position) <= e.def.follow_range * 1.2

func start(e: McEntity) -> void:
	_drink_cd = 0
	_nav_active = false
	_repath_cd = 0
	_unseen_ticks = 0
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	var t := e.target()
	_last_seen = t.global_position if t != null and is_instance_valid(t) else e.global_position
	e.play_anim(&"walk")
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
	e.data.erase("drinking")

func tick(e: McEntity) -> void:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return
	if _drink_cd > 0:
		_drink_cd -= 1
	_repath_cd = maxi(0, _repath_cd - 1)
	if e.can_see(_eye_of(t)):
		_unseen_ticks = 0
		_last_seen = t.global_position
	else:
		_unseen_ticks += 1
	_self_drink(e)
	e.data["look_at"] = _eye_of(t)
	var cd := int(e.data.get(&"cd_witch_throw", 0))
	if cd > 0:
		e.data[&"cd_witch_throw"] = cd - 1
	var d := e.global_position.distance_to(t.global_position)
	_move(e, t, d)
	if cd == 0 and _unseen_ticks == 0:
		_throw(e, t)

func _move(e: McEntity, t: Node3D, d: float) -> void:
	if d < KEEP_DIST:
		var away := e.global_position - t.global_position
		away.y = 0.0
		if away.length() <= 0.01:
			return
		var flee := e.global_position + away.normalized() * 4.0
		_nav_cell = Vector3i(floori(flee.x), 0, floori(flee.z))
		_nav_active = true
		_repath_cd = 10
		e.nav_to(flee)
		return
	if d > HOLD_DIST:
		var chase := t.global_position
		if _unseen_ticks > 0 and _last_seen != Vector3.ZERO:
			chase = _last_seen
		_nav_to_cell(e, chase)
		return
	if _nav_active:
		_nav_active = false
		e.stop_nav()

func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell or (not _nav_active and _repath_cd == 0):
		_nav_cell = cell
		_nav_active = true
		_repath_cd = 5
		e.nav_to(target)

func _on_nav(_reached: bool) -> void:
	_nav_active = false
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)

func _self_drink(e: McEntity) -> void:
	if _drink_cd > 0:
		return
	var kind := ""
	if e.health < e.def.max_health * HEAL_RATIO:
		e.heal(4.0)
		kind = "healing"
	elif bool(e.data.get("burning", false)):
		e.add_effect(&"minecraft:fire_resistance", 600, 0)
		kind = "fire_resistance"
	elif _feet_wet(e):
		e.add_effect(&"minecraft:water_breathing", 600, 0)
		kind = "water_breathing"
	else:
		var t := e.target()
		if t != null and is_instance_valid(t) \
				and e.global_position.distance_to(t.global_position) > SPEED_DIST:
			e.add_effect(&"minecraft:speed", 300, 0)
			kind = "speed"
	if kind == "":
		return
	_drink_cd = DRINK_CD
	e.data["drinking"] = kind
	e.play_anim(&"attack")

func _throw(e: McEntity, t: Node3D) -> void:
	var eye := e.global_position + Vector3(0, e.def.hitbox.y * 0.85, 0)
	var aim := _eye_of(t)
	var dir := (aim - eye).normalized()
	var sp := _RU.number(&"potion_speed", 30.0)
	var g := _RU.number(&"projectile_gravity", 0.0)
	var dh := Vector3(aim.x - eye.x, 0, aim.z - eye.z).length()
	if g > 0.0 and sp > 0.0 and dh > 1.0:
		var t_fly := dh / (sp / 20.0)
		dir = (aim - eye + Vector3(0, 0.5 * g * t_fly * t_fly, 0)).normalized()
	var payload := {"owner": e, "damage": _RU.number(&"potion_damage", 6.0),
		"splash_radius": _RU.number(&"potion_splash_radius", 1.5)}
	var effects := _pick_potion(e, t)
	if not effects.is_empty():
		payload["effects"] = effects
	var p := Mc.entities.spawn(POTION_ID, eye + dir * 0.5, payload)
	if p != null:
		p.launch(dir * sp)
	e.data[&"cd_witch_throw"] = int(_RU.number(&"witch_throw_cooldown", 60.0))
	e.play_anim(&"attack")

func _pick_potion(e: McEntity, t: Node3D) -> Array:
	var d := e.global_position.distance_to(t.global_position)
	if d >= SLOW_DIST and not _target_has(t, &"minecraft:slowness"):
		return POTION_SLOW
	if _target_hp(t) >= POISON_HP and not _target_has(t, &"minecraft:poison"):
		return POTION_POISON
	if d <= WEAK_DIST and not _target_has(t, &"minecraft:weakness"):
		return POTION_WEAK
	return []

func _target_has(t: Node3D, id: StringName) -> bool:
	if not t.has_method("get_effects"):
		return false
	for ef_v in t.call("get_effects"):
		if ef_v is Dictionary \
				and StringName(String((ef_v as Dictionary).get("id", ""))) == id:
			return true
	return false

func _target_hp(t: Node3D) -> float:
	var v: Variant = t.get("health")
	if v is float or v is int:
		return float(v)
	return 20.0

func _feet_wet(e: McEntity) -> bool:
	var p := e.global_position
	var st := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z)))
	if st == null or st.is_air() or st.def() == null:
		return false
	var d := st.def() as McBlockDef
	return d.is_fluid and d.light_emission == 0
