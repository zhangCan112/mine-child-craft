class_name PreyHunt
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var prey: Array[StringName] = []
@export var night_only := false
@export var is_target_goal := true

var _next_scan := 0

func _init() -> void:
	controls = 0

func _night_ok(e: McEntity) -> bool:
	if not night_only:
		return true
	if not bool(_RU.value(&"fox_night_only", night_only)):
		return true
	var max_l := _RU.number(&"sky_light_max", 0.0)
	if max_l <= 0.0:
		return false
	var factor := float(Mc.world.get_sky_light(Vector3i(floori(e.global_position.x),
			floori(e.global_position.y), floori(e.global_position.z)))) / max_l
	return factor < _RU.number(&"night_factor_max", 0.0)

func can_start(e: McEntity) -> bool:
	if bool(e.data.get("baby", false)) or bool(e.data.get("tamed", false)):
		return false
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now < _next_scan:
		return false
	_next_scan = now + 8
	return _nearest(e) != null

func _nearest(e: McEntity) -> McEntity:
	if prey.is_empty() or not _night_ok(e):
		return null
	var best: McEntity = null
	var best_d := INF
	for other in Mc.entities.overlap(e.global_position, e.def.follow_range):
		if other is McEntity and (other as McEntity).def != null \
				and (other as McEntity).def.id in prey and (other as McEntity).health > 0.0:
			var d := e.global_position.distance_to(other.global_position)
			if d < best_d:
				best_d = d
				best = other
	return best

func can_continue(e: McEntity) -> bool:
	if bool(e.data.get("tamed", false)):
		return false
	var t := e.target()
	return t != null and is_instance_valid(t) and t is McEntity and (t as McEntity).health > 0.0

func start(e: McEntity) -> void:
	var t := _nearest(e)
	if t != null:
		e.data["target"] = t

func stop(e: McEntity) -> void:
	e.data.erase("target")
