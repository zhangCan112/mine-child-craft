class_name VillagerAi
extends McGoal

const _SCAN_INTERVAL := 6
const _THREAT_RANGE := 8.0
const _FLEE_DIST := 8.0
const _RESTOCK_SPAN := 2400
const _DAY_TICKS := 24000
const _THREATS: Dictionary = {
	&"minecraft:zombie": true,
	&"minecraft:zombie_villager": true,
	&"minecraft:husk": true,
	&"minecraft:drowned": true,
	&"minecraft:pillager": true,
	&"minecraft:witch": true,
}

@export var speed_mult := 1.35
@export var is_target_goal := false

var _threat: Node3D = null
var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _flee_rot := 0
var _next_scan := 0
var _repath_cd := 0

func _init() -> void:
	controls = McGoal.MOVE

func can_start(e: McEntity) -> bool:
	_restock(e)
	_threat = _scan(e)
	return _threat != null

func can_continue(e: McEntity) -> bool:
	if _threat == null or not is_instance_valid(_threat):
		return false
	if _threat is McEntity and (_threat as McEntity).health <= 0.0:
		return false
	return e.global_position.distance_to(_threat.global_position) <= _THREAT_RANGE

func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = speed_mult
	e.play_anim(&"walk")
	_repath_cd = 0
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)

func stop(e: McEntity) -> void:
	e.stop_nav()
	_threat = null
	_repath_cd = 0
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)

func tick(e: McEntity) -> void:
	_restock(e)
	if _repath_cd > 0:
		_repath_cd -= 1
		return
	if _threat == null:
		return
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)
	var away := e.global_position - _threat.global_position
	away.y = 0
	if away.length() < 0.01:
		return
	var base := away.normalized()
	var target := e.global_position
	for k in range(8):
		var dir := base.rotated(Vector3.UP, float(_flee_rot + k) * 0.25 * PI)
		var dist := _FLEE_DIST
		while dist >= _FLEE_DIST * 0.5:
			var cand := e.global_position + dir * dist
			if Mc.world.is_loaded(Mc.world.chunk_of(
					Vector3i(floori(cand.x), 0, floori(cand.z)))):
				target = cand
				break
			dist -= 1.0
		if target != e.global_position:
			break
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:
		_nav_cell = cell
		_repath_cd = 6
		e.nav_to(target)

func _scan(e: McEntity) -> Node3D:
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now < _next_scan:
		return null
	_next_scan = now + _SCAN_INTERVAL
	for other_v in Mc.entities.overlap(e.global_position, _THREAT_RANGE, McEntities.LAYER_ENTITY):
		var other := other_v as McEntity
		if other == null or other == e or other.def == null:
			continue
		if other.health <= 0.0 or not _THREATS.has(other.def.id):
			continue
		return other
	return null

func _restock(e: McEntity) -> void:
	if Mc.clock == null:
		return
	var tick := int(Mc.clock.tick_count)
	var day := floori(float(tick) / float(_DAY_TICKS))
	if not e.data.has("restock_day"):
		e.data["restock_day"] = day
		e.data["restock_at"] = tick + _RESTOCK_SPAN
		return
	if int(e.data["restock_day"]) != day:
		e.data["restock_day"] = day
		e.data["trade_uses"] = 0
		e.data["restock_at"] = tick + _RESTOCK_SPAN
		return
	if tick >= int(e.data.get("restock_at", 0)):
		e.data["trade_uses"] = 0
		e.data["restock_at"] = tick + _RESTOCK_SPAN

func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
		_repath_cd = 12
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
