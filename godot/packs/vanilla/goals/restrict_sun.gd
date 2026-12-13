class_name RestrictSun
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const SHELTER_RADIUS := 8
const SHELTER_SAMPLES := 10
const SCAN_COOLDOWN := 20
const ARRIVE := 0.8

@export var is_target_goal := false

var _shelter := Vector3.ZERO
var _next_scan := 0

func _init() -> void:
	controls = McGoal.MOVE

func _burn_light() -> int:
	return int(_RU.number(&"daylight_burn_sky_light", 12.0))

func _burning(e: McEntity) -> bool:
	if e.def == null or not e.def.burns_in_daylight:
		return false
	if e.target() != null:
		return false
	if Mc.clock == null or Mc.clock.sky_light_factor() <= 0.5:
		return false
	var p := e.global_position
	var cell := Vector3i(floori(p.x), floori(p.y + 1.0), floori(p.z))
	return Mc.world.get_sky_light(cell) >= _burn_light()

func _is_loaded(cell: Vector3i) -> bool:
	return Mc.world.is_loaded(Mc.world.chunk_of(cell))

func _shelter_ok(cell: Vector3i) -> bool:
	if not _is_loaded(cell):
		return false
	var st := Mc.world.get_block(cell)
	if st != null and st.def() != null and st.def().is_fluid and st.def().light_emission == 0:
		return true
	return Mc.world.get_sky_light(cell) < _burn_light()

func _find_shelter(e: McEntity) -> Vector3:
	var p := e.global_position
	var base := Vector3i(floori(p.x), floori(p.y), floori(p.z))
	for _i in range(SHELTER_SAMPLES):
		var dx := e.rng.randi_range(-SHELTER_RADIUS, SHELTER_RADIUS)
		var dz := e.rng.randi_range(-SHELTER_RADIUS, SHELTER_RADIUS)
		if dx == 0 and dz == 0:
			continue
		var cell := base + Vector3i(dx, 0, dz)
		if _shelter_ok(cell):
			return Vector3(float(cell.x) + 0.5, float(cell.y) + 1.0, float(cell.z) + 0.5)
	return Vector3.ZERO

func can_start(e: McEntity) -> bool:
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now < _next_scan:
		return false
	if not _burning(e):
		return false
	_next_scan = now + SCAN_COOLDOWN
	_shelter = _find_shelter(e)
	return _shelter != Vector3.ZERO

func can_continue(e: McEntity) -> bool:
	return _burning(e) and e.global_position.distance_to(_shelter) > ARRIVE

func start(e: McEntity) -> void:
	e.play_anim(&"walk")
	e.nav_to(_shelter)

func stop(e: McEntity) -> void:
	e.stop_nav()
	_shelter = Vector3.ZERO
