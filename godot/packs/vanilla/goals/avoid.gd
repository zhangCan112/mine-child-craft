class_name Avoid
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const RANGE := 6.0
const FLEE_DIST := 8.0

const _LOVE_FOODS_EXTRA := {
	&"minecraft:rabbit": [&"minecraft:carrot", &"minecraft:golden_carrot", &"minecraft:dandelion"]
}

@export var mob_tag: StringName = &""
@export var speed_mult := 1.0
@export var is_target_goal := false

var _threat: Node3D = null
var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _flee_rot := 0
var _next_scan := 0

func _init() -> void:
	controls = McGoal.MOVE

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _love_foods(e: McEntity) -> Array:
	var key := e.def.id
	var t: Variant = _RU.value(&"breed_foods", {})
	if t is Dictionary and (t as Dictionary).has(key):
		return (t as Dictionary)[key] as Array
	var extra: Variant = _LOVE_FOODS_EXTRA.get(key, [])
	return extra as Array if extra is Array else []

func _holds_food(p: McPlayer, e: McEntity) -> bool:
	var foods := _love_foods(e)
	if foods.is_empty():
		return false
	var i := maxi(p.selected_slot, 0)
	var st := p.inventory.get_slot(i)
	if st == null or st.count <= 0:
		return false
	var id := st.item_id
	for f_v: Variant in foods:
		if StringName(String(f_v)) == id:
			return true
	return false

func _match(e: McEntity, other: McEntity) -> bool:
	if other == e or other.def == null or other.health <= 0.0:
		return false
	if mob_tag == &"":
		return false
	if mob_tag == &"minecraft:ocelot" or mob_tag == &"minecraft:cat":
		if other.def.id == &"minecraft:cat" or other.def.id == &"minecraft:ocelot":
			return true
	return other.def.id == mob_tag or other.def.category == mob_tag

func _scan(e: McEntity) -> Node3D:
	if mob_tag == &"player":
		var p := _player()
		if p == null or e.global_position.distance_to(p.global_position) > RANGE:
			return null
		if bool(e.data.get("tamed", false)) or bool(e.data.get("trusted", false)):
			return null
		if p.pose == &"sneak" \
				and (e.def.id == &"minecraft:ocelot" or e.def.id == &"minecraft:fox"):
			return null
		if _holds_food(p, e):
			return null
		return p
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now < _next_scan:
		return null
	for other_v in Mc.entities.overlap(e.global_position, RANGE, McEntities.LAYER_ENTITY):
		var other := other_v as McEntity
		if other != null and _match(e, other):
			return other
	_next_scan = now + 6
	return null

func can_start(e: McEntity) -> bool:
	_threat = _scan(e)
	return _threat != null

func can_continue(e: McEntity) -> bool:
	if _threat == null or not is_instance_valid(_threat):
		return false
	var bound := maxf(_RU.number(&"avoid_dist", 0.0), RANGE)
	return e.global_position.distance_to(_threat.global_position) <= bound

func start(e: McEntity) -> void:
	if not is_equal_approx(speed_mult, 1.0):
		e.data[&"speed_mult"] = speed_mult
	else:
		e.data[&"speed_mult"] = _RU.number(&"avoid_speed_mult", speed_mult)
	e.play_anim(&"walk")
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)

func stop(e: McEntity) -> void:
	e.stop_nav()
	_threat = null
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)

func tick(e: McEntity) -> void:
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
		var dist := FLEE_DIST
		while dist >= FLEE_DIST * 0.5:
			var cand := e.global_position + dir * dist
			if Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(floori(cand.x), 0, floori(cand.z)))):
				target = cand
				break
			dist -= 1.0
		if target != e.global_position:
			break
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(target)

func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
