class_name FishSchool
extends McGoal

const SCAN_INTERVAL := 10
const SCAN_DIST := 8.0
const PULL := 0.25

@export var is_target_goal := true

var _scan_left := 0
var _pull := Vector3.ZERO
var _has_school := false

func _init() -> void:
	controls = 0

func can_start(_e: McEntity) -> bool:
	return true

func can_continue(_e: McEntity) -> bool:
	return true

func tick(e: McEntity) -> void:
	_scan_left -= 1
	if _scan_left <= 0:
		_scan_left = SCAN_INTERVAL
		_scan(e)
	_blend(e)

func _scan(e: McEntity) -> void:
	var sum := Vector3.ZERO
	var count := 0
	for other_v in Mc.entities.overlap(e.global_position, SCAN_DIST):
		var other := other_v as McEntity
		if other == null or other == e or not is_instance_valid(other):
			continue
		if other.def == null or other.def.id != e.def.id or other.health <= 0.0:
			continue
		sum += other.global_position
		count += 1
	e.data["school_size"] = count + 1
	_has_school = false
	e.data.erase("school_pull")
	if count >= 1:
		var to_center := sum / float(count) - e.global_position
		if to_center.length() > 0.01:
			_has_school = true
			_pull = to_center.normalized()
			e.data["school_pull"] = _pull

func _blend(e: McEntity) -> void:
	if not _has_school:
		return
	var w_v: Variant = e.data.get("wish3d")
	if not (w_v is Vector3):
		return
	var w := w_v as Vector3
	if w.length_squared() < 0.0001 or _pull.length_squared() < 0.0001:
		return
	var mixed := w * (1.0 - PULL) + _pull * PULL
	if mixed.length_squared() > 0.0001:
		e.data["wish3d"] = mixed.normalized()
