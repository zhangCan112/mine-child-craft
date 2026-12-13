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
}

const _FALLBACK_LIMIT: int = 1000

var _world = null

var _queue: Array[Dictionary] = []
var _queued: Dictionary = {}

func _init(p_world = null) -> void:
	_world = p_world

func enqueue_neighbors(pos: Vector3i, from_state: McBlockState = null, limit_in: int = -1) -> void:
	var limit: int = limit_in if limit_in > 0 else _limit()
	if _queue.size() >= limit:
		return
	for off: Vector3i in _NEIGHBOR_ORDER:
		var p := pos + off
		if not _Topo.in_world(p.y):
			continue
		if _seen(p, pos):
			continue
		if _queue.size() >= limit:
			return
		var froms: Dictionary = _queued.get(p, {})
		froms[pos] = true
		_queued[p] = froms
		_queue.append({"pos": p, "from": pos, "from_state": from_state})

func process_tick() -> void:
	if _queue.is_empty():
		return
	var snapshot: Array = _queue
	_queue = []
	_queued.clear()
	var cb := Mc.hooks.get_hook(&"neighbor_update")
	var has_cb := cb.is_valid()
	for rec_v: Variant in snapshot:
		var rec: Dictionary = rec_v
		var pos: Vector3i = rec["pos"]
		var from: Vector3i = rec["from"]
		var from_state: McBlockState = rec["from_state"]
		_check_support(pos)
		if has_cb:
			_notify_neighbor(cb, pos, from, from_state)

func _seen(p: Vector3i, from: Vector3i) -> bool:
	if not _queued.has(p):
		return false
	return (_queued[p] as Dictionary).has(from)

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
	var anchor := _anchor_of(pos, def, state)
	var anchored := false
	var a_state: McBlockState = _world.get_block(anchor)
	if a_state != null and not a_state.is_air():
		var a_def := a_state.def()
		anchored = a_def != null and a_def.hitbox == "full" and not a_def.is_fluid
	if anchored:
		return
	Mc.clock.schedule(1, func() -> void: _break_detached(pos))

func _anchor_of(pos: Vector3i, def: McBlockDef, state: McBlockState) -> Vector3i:
	var attach_v: Variant = state.get_prop(&"attach")
	if attach_v is String and attach_v == "wall":
		return _facing_anchor(pos, state)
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
			return _facing_anchor(pos, state)
	return pos + Vector3i(0, -1, 0)

func _facing_anchor(pos: Vector3i, state: McBlockState) -> Vector3i:
	var v: Variant = state.get_prop(&"facing")
	if v is String and _FACING_ANCHOR.has(v):
		return pos + (_FACING_ANCHOR[v] as Vector3i)
	return pos + Vector3i(0, -1, 0)

func _notify_neighbor(cb: Callable, pos: Vector3i, from_pos: Vector3i, from_state: McBlockState) -> void:
	if _world == null or not _world.is_loaded(_Topo.chunk_of(pos)):
		return
	var state: McBlockState = _world.get_block(pos)
	var src := from_state
	if src == null:
		src = _world.get_block(from_pos)
	cb.call(pos, state, from_pos, src)

func _break_detached(pos: Vector3i) -> void:
	if _world == null or not is_instance_valid(_world):
		return
	var old: McBlockState = _world.get_block(pos)
	if old == null or old.is_air():
		return
	_world.edit(pos, McBlockState.new(), &"entity")
