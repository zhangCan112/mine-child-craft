extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _NEIGHBOR_ORDER: Array[Vector3i] = [
	Vector3i(-1, 0, 0), Vector3i(1, 0, 0),
	Vector3i(0, 0, -1), Vector3i(0, 0, 1),
	Vector3i(0, -1, 0), Vector3i(0, 1, 0),
]

const _FACING_ANCHOR := {
	"north": Vector3i(0, 0, 1),
	"south": Vector3i(0, 0, -1),
	"east": Vector3i(-1, 0, 0),
	"west": Vector3i(1, 0, 0),
	"up": Vector3i(0, -1, 0),
	"down": Vector3i(0, 1, 0),
}

const _FALLBACK_LIMIT: int = 1000

var _world = null
var _redstone = null

var _queue: Array[Dictionary] = []
var _deferred: Array[Dictionary] = []
var _queued: Dictionary = {}

func _init(p_world = null) -> void:
	_world = p_world

func clear() -> void:
	_queue.clear()
	_deferred.clear()
	_queued.clear()

func attach_redstone(runtime) -> void:
	_redstone = runtime

func enqueue_neighbors(pos: Vector3i, from_state: McBlockState = null, limit_in: int = -1,
		include_self: bool = false) -> void:
	var limit: int = limit_in if limit_in > 0 else _limit()
	if include_self:
		_push(pos, pos, from_state, limit)
	for off: Vector3i in _NEIGHBOR_ORDER:
		var p := pos + off
		if _Topo.in_world(p.y):
			_push(p, pos, from_state, limit)

func _push(p: Vector3i, from: Vector3i, from_state: McBlockState, limit: int) -> void:
	if _seen(p, from):
		return
	var rec := {"pos": p, "from": from, "from_state": from_state}
	_mark(p, from)
	if _queue.size() < limit:
		_queue.append(rec)
	else:
		_deferred.append(rec)

func process_tick() -> void:
	if _queue.is_empty() and _deferred.is_empty():
		return
	var snapshot: Array = _queue
	_queue = []
	_queued.clear()
	var room: int = _limit() - snapshot.size()
	if room > 0 and not _deferred.is_empty():
		var take: int = mini(room, _deferred.size())
		snapshot.append_array(_deferred.slice(0, take))
		_deferred = _deferred.slice(take)
	var cb := Mc.hooks.get_hook(&"neighbor_update")
	var has_cb := cb.is_valid()
	for rec_v: Variant in snapshot:
		var rec: Dictionary = rec_v
		var pos: Vector3i = rec["pos"]
		var from: Vector3i = rec["from"]
		var from_state: McBlockState = rec["from_state"]
		_check_support(pos)
		if _redstone != null:
			_redstone.wake_updated(pos)
		if has_cb:
			_notify_neighbor(cb, pos, from, from_state)

func _mark(p: Vector3i, from: Vector3i) -> void:
	var froms_v: Variant = _queued.get(p)
	if froms_v is Vector3i:
		_queued[p] = [froms_v, from]
	elif froms_v is Array:
		(froms_v as Array).append(from)
	else:
		_queued[p] = from

func _seen(p: Vector3i, from: Vector3i) -> bool:
	var v: Variant = _queued.get(p)
	if v is Vector3i:
		return v == from
	if v is Array:
		return (v as Array).has(from)
	return false

func _limit() -> int:
	var v: int = int(_Rule.value(&"neighbor_update_limit"))
	if v <= 0:
		return _FALLBACK_LIMIT
	return v

func _check_support(pos: Vector3i) -> void:
	if _world == null or not _world.is_loaded(_Topo.chunk_of(pos)):
		return
	var state: McBlockState = _world.get_block(pos)
	if state == null or state.is_air():
		return
	var def := state.def()
	if def == null or def.support == &"" or def.support == &"none":
		return
	if _supported(pos, def, state):
		return
	Mc.clock.schedule(1, func() -> void: _break_detached(pos))

func _supported(pos: Vector3i, def: McBlockDef, state: McBlockState) -> bool:
	if stacked_on_twin(pos, def, state, _world):
		return true
	if stacked_same(pos, def, _world):
		return true
	var anchored := anchored_state(_world.get_block(_anchor_of(pos, def, state)))
	if not anchored and _wall_no_facing(state):
		for off: Vector3i in _NEIGHBOR_ORDER:
			if off.y == 0 and anchored_state(_world.get_block(pos + off)):
				anchored = true
				break
	return anchored

static func anchored_state(a_state: McBlockState) -> bool:
	if a_state == null or a_state.is_air():
		return false
	var a_def := a_state.def()
	if a_def == null or a_def.is_fluid:
		return false
	if a_def.hitbox == "full" or a_def.hitbox == "path":
		return true
	if a_def.hitbox == "slab":
		var kind: Variant = a_state.get_prop(&"type")
		var ks := String(kind) if kind is String else ""
		return ks == "top" or ks == "double"
	if a_def.hitbox == "stairs":
		var half: Variant = a_state.get_prop(&"half")
		return half is String and String(half) == "top"
	return false

func _anchored(a_state: McBlockState) -> bool:
	return anchored_state(a_state)

func _wall_no_facing(state: McBlockState) -> bool:
	var attach_v: Variant = state.get_prop(&"attach")
	return attach_v is String and String(attach_v) == "wall" \
			and not (state.get_prop(&"facing") is String)

func _anchor_of(pos: Vector3i, def: McBlockDef, state: McBlockState) -> Vector3i:
	return anchor_for(pos, def, state)

static func anchor_for(pos: Vector3i, def: McBlockDef, state: McBlockState) -> Vector3i:
	var attach_v: Variant = state.get_prop(&"attach")
	if attach_v is String and attach_v == "wall":
		return facing_anchor(pos, state)
	match def.support:
		&"floor":
			return pos + Vector3i(0, -1, 0)
		&"ceiling":
			return pos + Vector3i(0, 1, 0)
		&"side_north":
			return pos + Vector3i(0, 0, 1)
		&"side_south":
			return pos + Vector3i(0, 0, -1)
		&"side_east":
			return pos + Vector3i(-1, 0, 0)
		&"side_west":
			return pos + Vector3i(1, 0, 0)
		&"side_facing":
			return facing_anchor(pos, state)
	return pos + Vector3i(0, -1, 0)

func _facing_anchor(pos: Vector3i, state: McBlockState) -> Vector3i:
	return facing_anchor(pos, state)

static func facing_anchor(pos: Vector3i, state: McBlockState) -> Vector3i:
	var v: Variant = state.get_prop(&"facing")
	if (v is String or v is StringName) and _FACING_ANCHOR.has(String(v)):
		return pos + (_FACING_ANCHOR[String(v)] as Vector3i)
	return pos + Vector3i(0, -1, 0)

static func facing_of(normal: Vector3) -> StringName:
	if absf(normal.x) >= absf(normal.z):
		return &"east" if normal.x > 0 else &"west"
	return &"south" if normal.z > 0 else &"north"

static func facing_dir(state: McBlockState) -> Vector3i:
	var v: Variant = state.get_prop(&"facing")
	if v is String and _FACING_ANCHOR.has(v):
		var a: Vector3i = _FACING_ANCHOR[v]
		return Vector3i(-a.x, 0, -a.z)
	return Vector3i(0, 0, 1)

static func twin_offset(def: McBlockDef, state: McBlockState) -> Vector3i:
	var halves: Variant = def.properties.get(&"half", null)
	if not (halves is Array):
		return Vector3i.ZERO
	var part: Variant = state.get_prop(&"half")
	if not (part is String):
		return Vector3i.ZERO
	var vals: Array = halves
	var ps := String(part)
	if vals.has(&"lower") and vals.has(&"upper"):
		return Vector3i(0, 1, 0) if ps == "lower" else Vector3i(0, -1, 0)
	if vals.has(&"foot") and vals.has(&"head"):
		return facing_dir(state) if ps == "foot" else -facing_dir(state)
	return Vector3i.ZERO

static func stacked_same(pos: Vector3i, def: McBlockDef, world) -> bool:
	if def.support != &"floor":
		return false
	return world.get_block(pos + Vector3i(0, -1, 0)).def_id == def.id

static func stacked_on_twin(pos: Vector3i, def: McBlockDef, state: McBlockState, world) -> bool:
	var off := twin_offset(def, state)
	if off != Vector3i(0, -1, 0):
		return false
	var below: McBlockState = world.get_block(pos + off)
	return below.def_id == def.id and str(below.get_prop(&"half")) == "lower"

func _notify_neighbor(cb: Callable, pos: Vector3i, from_pos: Vector3i, from_state: McBlockState) -> void:
	if _world == null or not _world.is_loaded(_Topo.chunk_of(pos)):
		return
	var state: McBlockState = _world.get_block(pos)
	var src := from_state
	if src == null:
		src = _world.get_block(from_pos)
	cb.call(pos, state, from_pos, src)

func _break_detached(pos: Vector3i) -> void:
	if _world == null or not is_instance_valid(_world) or not _world.is_loaded(_Topo.chunk_of(pos)):
		return
	var old: McBlockState = _world.get_block(pos)
	if old == null or old.is_air():
		return
	var def := old.def()
	if def == null or def.support == &"" or def.support == &"none":
		return
	if _supported(pos, def, old):
		return
	_world.edit(pos, McBlockState.new(), &"entity")
