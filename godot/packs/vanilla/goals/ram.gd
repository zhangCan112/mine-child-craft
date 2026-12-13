class_name Ram
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var charge_dist := 12.0
@export var charge_ticks := 20
@export var speed_mult := 3.0
@export var cooldown := 60
@export var damage := 2.0
@export var knockback := Vector3(0.8, 0.3, 0.0)
@export var hit_dist := 0.9
@export var is_target_goal := false

var _launched := false
var _dash_ticks := 0
var _dash := Vector3.ZERO
var _dir := Vector3.ZERO

func _init() -> void:
	controls = McGoal.MOVE

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _target_ok(e: McEntity) -> Node3D:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return null
	if t is McEntity and (t as McEntity).health <= 0.0:
		return null
	if t is McPlayer and (t as McPlayer).health <= 0.0:
		return null
	return t

func _on_cd(e: McEntity) -> bool:
	return _now() < int(e.data.get(&"ram_cd_until", 0))

func _cooldown(e: McEntity) -> void:
	var cd := int(_RU.number(&"ram_cooldown", float(cooldown)))
	e.data[&"ram_cd_until"] = _now() + cd
	e.data[&"cd_ram"] = cd

func can_start(e: McEntity) -> bool:
	if _on_cd(e) or _launched:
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
	e.data.erase(&"cd_ram")
	e.stop_nav()
	e.play_anim(&"ram_attack")

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"charge")
	_launched = false
	_dash_ticks = 0
	_dash = Vector3.ZERO

func tick(e: McEntity) -> void:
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
		_dir = Vector3(to_t.x, 0, to_t.z).normalized()
		var spd := _RU.number(&"ram_speed_mult", speed_mult) * e.def.move_speed * 20.0
		_dash = _dir * spd
		e.launch(_dash + Vector3(0, 0.2 * 20.0, 0))
		e.play_anim(&"attack")
		_launched = true
		_dash_ticks = 0
		return
	if not _launched:
		return
	_dash_ticks += 1
	e.launch(_dash)
	var reach := maxf(_RU.number(&"ram_hit_dist", hit_dist), 1.35)
	if e.global_position.distance_to(t.global_position) <= reach:
		t.damage(_RU.number(&"ram_damage", damage),
			{"kind": &"mob_attack", "attacker": e})
		t.knockback(_dir * knockback.x + Vector3(0.0, knockback.y, 0.0))
		_cooldown(e)
		_launched = false
		return
	if (_dash_ticks >= 4 and e.is_on_floor()) or _dash_ticks >= 25:
		_cooldown(e)
		_launched = false
