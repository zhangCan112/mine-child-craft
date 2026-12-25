class_name PolarBearProtect
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var scan_interval := 10
@export var cub_radius := 8.0
@export var threat_dist := 6.0
@export var is_target_goal := false

func _init() -> void:
	controls = 0

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _scan_threat(e: McEntity) -> void:
	e.data[&"cub_threat"] = false
	var p := _player()
	if p == null:
		return
	var radius := _RU.number(&"polar_bear_cub_radius", cub_radius)
	for o_v in Mc.entities.overlap(e.global_position, radius):
		var o := o_v as McEntity
		if o == null or o == e or o.def == null or o.def.id != e.def.id:
			continue
		if not bool(o.data.get("baby", false)) or o.health <= 0.0:
			continue
		if o.global_position.distance_to(p.global_position) \
				<= _RU.number(&"polar_bear_threat_dist", threat_dist):
			e.data[&"cub_threat"] = true
			e.data["target"] = p
			return

func _is_baby(e: McEntity) -> bool:
	return bool(e.data.get("baby", false))

func can_start(e: McEntity) -> bool:
	if _is_baby(e):
		return e.target() != null or e.data.has("hurt_by")
	var now := _now()
	if now >= int(e.data.get(&"cub_scan_at", 0)):
		e.data[&"cub_scan_at"] = now + scan_interval
		_scan_threat(e)
	return bool(e.data.get(&"cub_threat", false))

func can_continue(e: McEntity) -> bool:
	if _is_baby(e):
		return e.target() != null or e.data.has("hurt_by")
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	if t is McEntity and (t as McEntity).health <= 0.0:
		return false
	if t is McPlayer and (t as McPlayer).health <= 0.0:
		return false
	return bool(e.data.get(&"cub_threat", false))

func start(e: McEntity) -> void:
	if _is_baby(e):
		e.data.erase("target")
		e.data.erase("hurt_by")

func stop(e: McEntity) -> void:
	e.data.erase("target")
	if _is_baby(e):
		e.data.erase("hurt_by")

func tick(e: McEntity) -> void:
	if _is_baby(e):
		e.data.erase("target")
		e.data.erase("hurt_by")
		return
	var now := _now()
	if now >= int(e.data.get(&"cub_scan_at", 0)):
		e.data[&"cub_scan_at"] = now + scan_interval
		_scan_threat(e)
