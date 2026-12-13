class_name FrogHunt
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const PREY := &"minecraft:slime_small"

@export var scan_dist := 8.0
@export var strike_dist := 2.2
@export var cooldown := 40
@export var is_target_goal := false

var _prey_ref: McEntity = null
var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _nearest(e: McEntity) -> McEntity:
	var best: McEntity = null
	var best_d := INF
	for o_v in Mc.entities.overlap(e.global_position,
			_RU.number(&"frog_hunt_dist", scan_dist)):
		var o := o_v as McEntity
		if o == null or o == e or o.def == null or o.health <= 0.0:
			continue
		if o.def.id != PREY:
			continue
		var d := e.global_position.distance_to(o.global_position)
		if d < best_d:
			best_d = d
			best = o
	return best

func can_start(e: McEntity) -> bool:
	if _now() < int(e.data.get(&"frog_hunt_cd", 0)):
		return false
	return _nearest(e) != null

func can_continue(e: McEntity) -> bool:
	if _prey_ref == null or not is_instance_valid(_prey_ref) \
			or _prey_ref.health <= 0.0:
		return false
	return e.global_position.distance_to(_prey_ref.global_position) \
		<= _RU.number(&"frog_hunt_dist", scan_dist) + 1.0

func start(e: McEntity) -> void:
	_prey_ref = _nearest(e)
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	e.play_anim(&"walk")

func stop(e: McEntity) -> void:
	e.stop_nav()
	_prey_ref = null
	e.data.erase("look_at")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)

func tick(e: McEntity) -> void:
	var t := _prey_ref
	if t == null or not is_instance_valid(t):
		return
	e.data["look_at"] = t.global_position
	if e.global_position.distance_to(t.global_position) \
			<= _RU.number(&"frog_strike_dist", strike_dist):
		_strike(e, t)
		return
	var cell := Vector3i(floori(t.global_position.x), 0, floori(t.global_position.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(t.global_position)

func _strike(e: McEntity, t: McEntity) -> void:
	e.stop_nav()
	e.play_anim(&"tongue")
	e.data[&"frog_hunt_cd"] = _now() + int(_RU.number(&"frog_hunt_cooldown",
		float(cooldown)))
	t.damage(999.0, {"kind": &"attack", "attacker": e})
	_prey_ref = null
