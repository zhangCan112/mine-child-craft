class_name GolemGuard
extends McGoal

const _SCAN_INTERVAL := 8
const _SCAN_RANGE := 16.0
const _KEEP_RANGE := 24.0
const _CREEPER_ID := &"minecraft:creeper"

var _next_scan := 0

func can_start(e: McEntity) -> bool:
	var best := _scan(e)
	if best == null:
		return false
	e.data["target"] = best
	return true

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t) or not (t is McEntity):
		return false
	var ent := t as McEntity
	if ent.health <= 0.0:
		return false
	return e.global_position.distance_to(ent.global_position) <= _KEEP_RANGE

func stop(e: McEntity) -> void:
	e.data.erase("target")

func _scan(e: McEntity) -> McEntity:
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now < _next_scan:
		return null
	_next_scan = now + _SCAN_INTERVAL
	var best: McEntity = null
	var best_d := _SCAN_RANGE
	for other_v in Mc.entities.overlap(e.global_position, _SCAN_RANGE, McEntities.LAYER_ENTITY):
		var other := other_v as McEntity
		if other == null or other == e or other.def == null:
			continue
		if other.health <= 0.0 or other.def.category != &"hostile":
			continue
		if other.def.id == _CREEPER_ID:
			continue
		var d := e.global_position.distance_to(other.global_position)
		if d < best_d:
			best_d = d
			best = other
	return best
