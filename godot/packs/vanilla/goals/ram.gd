class_name Ram
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var charge_dist := 12.0
@export var charge_ticks := 20
@export var speed_mult := 3.0
@export var cooldown := 60
@export var damage := 2.0
@export var is_target_goal := false

var _launched := false
var _dash := Vector3.ZERO

func _init() -> void:
	controls = McGoal.MOVE

func _target_ok(e: McEntity) -> Node3D:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return null
	if t is McEntity and (t as McEntity).health <= 0.0:
		return null
	if t is McPlayer and (t as McPlayer).health <= 0.0:
		return null
	return t

func can_start(e: McEntity) -> bool:
	if int(e.data.get(&"cd_ram", 0)) != 0 or _launched:
		return false
	var t := _target_ok(e)
	if t == null:
		return false
	var d := e.global_position.distance_to(t.global_position)
	if d > _RU.number(&"ram_charge_dist", charge_dist):
		return false
	return e.can_see(t.global_position + Vector3(0, 1.0, 0))

func can_continue(e: McEntity) -> bool:
	if _target_ok(e) == null:
		return false
	if int(e.data.get(&"charge", -1)) >= 0:
		return true
	return _launched

func start(e: McEntity) -> void:
	e.data[&"charge"] = 0

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"charge")
	_launched = false
	_dash = Vector3.ZERO

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_ram", 0))
	if cd > 0:
		e.data[&"cd_ram"] = cd - 1
	var t := _target_ok(e)
	if t == null:
		return
	var chg := int(e.data.get(&"charge", -1))
	if chg >= 0:
		chg += 1
		if chg < int(_RU.number(&"ram_charge_ticks", float(charge_ticks))):
			e.data[&"charge"] = chg
			return
		e.data.erase(&"charge")
		var to_t := t.global_position - e.global_position
		var dir := Vector3(to_t.x, 0, to_t.z).normalized()
		var spd := _RU.number(&"ram_speed_mult", speed_mult) * e.def.move_speed * 20.0
		_dash = dir * spd
		e.launch(_dash + Vector3(0, 0.2 * 20.0, 0))
		e.play_anim(&"attack")
		_launched = true
		return
	if not _launched:
		return
	e.launch(_dash)
	for o_v in Mc.entities.overlap(e.global_position, 0.9,
			McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER):
		if o_v == t:
			t.damage(_RU.number(&"ram_damage", damage),
				{"kind": &"mob_attack", "attacker": e})
			e.data[&"cd_ram"] = int(_RU.number(&"ram_cooldown", float(cooldown)))
			_launched = false
			return
	if e.is_on_floor():
		_launched = false
