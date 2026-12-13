class_name Teleport
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const TRIES := 16
const DODGE_MIN := 2.0
const DODGE_MAX := 8.0
const WATER_HURT_EVERY := 10
const WATER_HURT := 1.0
const ANGER_TICKS := 600

@export var radius := 16.0
@export var cooldown := 40
@export var night_only := false
@export var on_look := false
@export var range_rule: StringName = &"enderman_teleport_range"
@export var cooldown_rule: StringName = &"enderman_teleport_cooldown"
@export var is_target_goal := false

var _water_cd := 0

func _init() -> void:
	controls = McGoal.MOVE

func _tp_range() -> float:
	return _RU.number(range_rule, radius)

func _tp_cooldown() -> int:
	return int(_RU.number(cooldown_rule, float(cooldown)))

func _night_ok() -> bool:
	if not night_only:
		return true
	return Mc.clock.sky_light_factor() <= _RU.number(&"night_factor_max", 1.0)

func _feet_wet(e: McEntity) -> bool:
	var p := e.global_position
	var st := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z)))
	if st == null or st.is_air() or st.def() == null:
		return false
	var d := st.def() as McBlockDef
	return d.is_fluid and d.light_emission == 0

func can_start(e: McEntity) -> bool:
	controls = 0
	if _feet_wet(e):
		return true
	if int(e.data.get("tp_cd", 0)) != 0:
		return false
	if not _night_ok():
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _tp_range()

func can_continue(e: McEntity) -> bool:
	if _feet_wet(e):
		return true
	var t := e.target()
	return t != null and is_instance_valid(t) and _night_ok()

func start(e: McEntity) -> void:
	e.play_anim(&"teleport")

func stop(_e: McEntity) -> void:
	pass

func tick(e: McEntity) -> void:
	if _feet_wet(e):
		_water_tick(e)
		return
	_anger_tick(e)
	var cd := int(e.data.get("tp_cd", 0))
	if cd > 0:
		e.data["tp_cd"] = cd - 1
		return
	if not _night_ok():
		return
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return
	if e.global_position.distance_to(t.global_position) <= DODGE_MIN:
		return
	var dest := _pick(e, t)
	if dest != Vector3.ZERO:
		e.teleport(dest)
		e.data["tp_cd"] = _tp_cooldown()

func _water_tick(e: McEntity) -> void:
	if _water_cd > 0:
		_water_cd -= 1
		return
	e.damage(WATER_HURT, {"kind": &"drown"})
	_water_cd = WATER_HURT_EVERY
	_tp_dry(e)

func _tp_dry(e: McEntity) -> void:
	var c := e.global_position
	for i in TRIES * 2:
		var ang := e.rng.randf() * TAU
		var dist := DODGE_MIN + e.rng.randf() * (DODGE_MAX - DODGE_MIN)
		var p := Vector3(c.x + cos(ang) * dist, c.y, c.z + sin(ang) * dist)
		var cell := Vector3i(floori(p.x), floori(p.y - 0.5), floori(p.z))
		var ground := Mc.world.get_block(cell)
		if ground == null or ground.is_air():
			continue
		var gd := ground.def()
		if gd != null and (gd as McBlockDef).is_fluid:
			continue
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		var head2 := Mc.world.get_block(cell + Vector3i(0, 2, 0))
		if (head == null or head.is_air()) and (head2 == null or head2.is_air()):
			e.teleport(Vector3(p.x, float(cell.y) + 1.0, p.z))
			e.data["tp_cd"] = _tp_cooldown()
			_water_cd = WATER_HURT_EVERY
			return

func _anger_tick(e: McEntity) -> void:
	if not bool(e.data.get("angry", false)):
		return
	var au := int(e.data.get("anger_until", 0))
	if au <= 0 or int(Mc.clock.tick_count) <= au:
		return
	var t := e.target()
	if t != null and is_instance_valid(t) and e.can_see(t.global_position):
		return
	e.data.erase("angry")
	e.data.erase("anger_until")
	if e.target() is McPlayer:
		e.data.erase("target")

func _pick(e: McEntity, t: Node3D) -> Vector3:
	var c := t.global_position
	for i in TRIES:
		var ang := e.rng.randf() * TAU
		var dist := DODGE_MIN + e.rng.randf() * (DODGE_MAX - DODGE_MIN)
		var p := Vector3(c.x + cos(ang) * dist, c.y, c.z + sin(ang) * dist)
		var cell := Vector3i(floori(p.x), floori(p.y - 0.5), floori(p.z))
		var ground := Mc.world.get_block(cell)
		if ground == null or ground.is_air():
			continue
		var gd := ground.def()
		if gd != null and (gd as McBlockDef).is_fluid:
			continue
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		var head2 := Mc.world.get_block(cell + Vector3i(0, 2, 0))
		if (head == null or head.is_air()) and (head2 == null or head2.is_air()):
			return p
	return Vector3.ZERO
