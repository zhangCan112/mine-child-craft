class_name ZombieReinforce
extends McGoal

const CONVERT_TICKS := 600
const CALL_RADIUS := 16.0
const CALL_CHANCE := 0.3

var _last_hp := -1.0

func _init() -> void:
	controls = 0

func can_start(_e: McEntity) -> bool:
	return true

func can_continue(_e: McEntity) -> bool:
	return true

func start(e: McEntity) -> void:
	_last_hp = e.health

func stop(_e: McEntity) -> void:
	_last_hp = -1.0

func tick(e: McEntity) -> void:
	_reinforce_tick(e)
	_drown_tick(e)

func _reinforce_tick(e: McEntity) -> void:
	if _last_hp < 0.0:
		_last_hp = e.health
		return
	if e.health >= _last_hp:
		_last_hp = e.health
		return
	_last_hp = e.health
	if e.rng.randf() >= CALL_CHANCE:
		return
	var caller_v: Variant = e.data.get("hurt_by")
	if not (caller_v is Node3D) or not is_instance_valid(caller_v as Node3D):
		return
	_call_allies(e, caller_v as Node3D)

func _call_allies(e: McEntity, attacker: Node3D) -> void:
	for other_v in Mc.entities.overlap(e.global_position, CALL_RADIUS):
		var other := other_v as McEntity
		if other == null or other == e or not is_instance_valid(other):
			continue
		if other.def == null or other.def.id != e.def.id:
			continue
		if other.target() != null:
			continue
		other.data["target"] = attacker

func _drown_tick(e: McEntity) -> void:
	var head := Mc.world.get_block(_head_cell(e))
	if not _is_water(head):
		e.data["drown_convert_ticks"] = 0
		return
	var n := int(e.data.get("drown_convert_ticks", 0)) + 1
	e.data["drown_convert_ticks"] = n
	if n < CONVERT_TICKS:
		return
	var next := &""
	if e.def.id == &"minecraft:zombie":
		next = &"minecraft:drowned"
	elif e.def.id == &"minecraft:husk":
		next = &"minecraft:zombie"
	if next == &"":
		e.data["drown_convert_ticks"] = 0
		return
	Mc.entities.spawn(next, e.global_position, {})
	e.data["drown_convert_ticks"] = 0
	e.despawn(false)

func _head_cell(e: McEntity) -> Vector3i:
	var p := e.global_position
	return Vector3i(floori(p.x), floori(p.y + e.def.hitbox.y * 0.9), floori(p.z))

func _is_water(st: McBlockState) -> bool:
	if st == null or st.is_air() or st.def() == null:
		return false
	var d := st.def() as McBlockDef
	return d.is_fluid and d.light_emission == 0
