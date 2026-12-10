class_name Teleport
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const TRIES := 16
const TP_NEAR := 2.0

@export var radius := 16.0
@export var cooldown := 40
@export var night_only := false
@export var on_look := false
@export var range_rule: StringName = &"enderman_teleport_range"
@export var cooldown_rule: StringName = &"enderman_teleport_cooldown"
@export var is_target_goal := false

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

func can_start(e: McEntity) -> bool:
	controls = 0
	if int(e.data.get("tp_cd", 0)) != 0:
		return false
	if not _night_ok():
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _tp_range()

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and _night_ok()

func start(e: McEntity) -> void:
	e.play_anim(&"teleport")

func stop(_e: McEntity) -> void:
	pass

func tick(e: McEntity) -> void:
	var cd := int(e.data.get("tp_cd", 0))
	if cd > 0:
		e.data["tp_cd"] = cd - 1
		return
	if not _night_ok():
		return
	var t := e.target()
	if t == null:
		return
	var dest := _pick(e, t)
	if dest != Vector3.ZERO:
		e.teleport(dest)
		e.data["tp_cd"] = _tp_cooldown()

func _pick(e: McEntity, t: Node3D) -> Vector3:
	var r := minf(_tp_range(), TP_NEAR)
	var c := t.global_position
	for i in TRIES:
		var ang := e.rng.randf() * TAU
		var dist := e.rng.randf() * r
		var p := Vector3(c.x + cos(ang) * dist, c.y, c.z + sin(ang) * dist)
		var cell := Vector3i(floori(p.x), floori(p.y - 0.5), floori(p.z))
		var ground := Mc.world.get_block(cell)
		if ground == null or ground.is_air():
			continue
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		var head2 := Mc.world.get_block(cell + Vector3i(0, 2, 0))
		if (head == null or head.is_air()) and (head2 == null or head2.is_air()):
			return p
	return Vector3.ZERO
