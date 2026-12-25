extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Redstone := preload("res://mc_engine/internal/redstone_engine.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _BLOCK_KINDS: Array[StringName] = [&"block_place", &"block_destroy", &"block_activate", &"block_deactivate",
	&"block_open", &"block_close", &"container_open", &"container_close", &"note_block_play", &"prime_fuse"]
const _GROUND_KINDS: Array[StringName] = [&"step", &"hit_ground"]

func _init() -> void:
	if Mc.events == null:
		return
	Mc.events.on(&"block_broken", _on_block_broken)
	Mc.events.on(&"block_edited", _on_block_edited)
	Mc.events.on(&"entity_hurt", _on_entity_hurt)
	Mc.events.on(&"entity_died", _on_entity_died)
	Mc.events.on(&"explosion", _on_explosion)
	Mc.events.on(&"lightning_struck", _on_lightning)

func _notification(what: int) -> void:
	if what == NOTIFICATION_PREDELETE and Mc.events != null and is_instance_valid(Mc.events):
		Mc.events.off_all(self)

func _on_block_broken(pos: Vector3i, state: McBlockState, _who) -> void:
	emit(pos, &"block_destroy", null, state)

func _on_block_edited(pos: Vector3i, old: McBlockState, new_st: McBlockState, cause: StringName) -> void:
	if cause == &"player_place" and new_st != null and not new_st.is_air():
		emit(pos, &"block_place")
		return
	if old == null or new_st == null or old.is_air() or old.def_id != new_st.def_id:
		return
	var def := new_st.def()
	if def == null:
		return
	for pair: Array in [[&"open", &"block_open", &"block_close"], [&"powered", &"block_activate", &"block_deactivate"],
			[&"extended", &"block_activate", &"block_deactivate"]]:
		var key: StringName = pair[0]
		if not def.properties.has(key):
			continue
		var was := bool(old.get_prop(key))
		var now := bool(new_st.get_prop(key))
		if was != now:
			emit(pos, pair[1] if now else pair[2])

func _on_entity_hurt(who, _amount: float, _source: Dictionary) -> void:
	_at_entity(who, &"entity_damage")

func _on_entity_died(who, _cause: StringName) -> void:
	_at_entity(who, &"entity_die")

func _on_explosion(center: Vector3, _power: float) -> void:
	emit(_Topo.floor_pos(center), &"explode")

func _on_lightning(cell: Variant) -> void:
	if cell is Vector3i:
		emit(cell, &"lightning_strike")

func _at_entity(who: Variant, kind: StringName) -> void:
	if is_instance_valid(who) and who is Node3D and Mc.world != null:
		emit(_Topo.floor_pos((who as Node3D).global_position), kind, who)

static func emit(pos: Vector3i, kind: StringName, who: Node3D = null, subject: McBlockState = null) -> void:
	if Mc.events == null or not is_instance_valid(Mc.events):
		return
	var table: Variant = _Rule.value(&"vibration_frequencies")
	if not (table is Dictionary):
		return
	var freq := int((table as Dictionary).get(String(kind), 0))
	if freq <= 0:
		return
	if _quiet(kind, freq, who, pos, subject):
		return
	Mc.events.emit(&"vibration", [pos, freq, who])

static func _quiet(kind: StringName, freq: int, who: Node3D, pos: Vector3i, subject: McBlockState) -> bool:
	if is_instance_valid(who) and who is McPlayer and bool((who as McPlayer)._sneak):
		var quiet: Variant = _Rule.value(&"vibration_sneak_quiet")
		if quiet is Array:
			for q_v: Variant in quiet:
				if (q_v is int or q_v is float) and int(q_v) == freq:
					return true
	if Mc.world == null:
		return true
	if _BLOCK_KINDS.has(kind):
		return _occluder(pos, subject)
	if _GROUND_KINDS.has(kind):
		return _occluder(pos + Vector3i(0, -1, 0), null)
	return false

static func _occluder(pos: Vector3i, subject: McBlockState) -> bool:
	if not _Topo.in_world(pos.y):
		return false
	var st := subject if subject != null else Mc.world.get_block(pos)
	var def := st.def()
	return def != null and _Redstone._listed(&"vibration_occluders", def)
