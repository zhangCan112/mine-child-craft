extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _NEIGHBOR_ORDER: Array[Vector3i] = [
	Vector3i(-1, 0, 0), Vector3i(1, 0, 0),
	Vector3i(0, 0, -1), Vector3i(0, 0, 1),
	Vector3i(0, -1, 0), Vector3i(0, 1, 0),
]

var _world = null

var _queue: Array[Vector3i] = []
var _queued: Dictionary = {}

func _init(p_world = null) -> void:
	_world = p_world

func enqueue_neighbors(pos: Vector3i, _from_state: McBlockState = null) -> void:
	for off in _NEIGHBOR_ORDER:
		var p := pos + off
		if not _Topo.in_world(p.y):
			continue
		if _queued.has(p):
			continue
		_queued[p] = true
		_queue.append(p)

func process_tick() -> void:
	if _queue.is_empty():
		return
	var snapshot := _queue
	_queue = []
	_queued.clear()
	for pos in snapshot:
		_check_one(pos)

func _check_one(pos: Vector3i) -> void:
	if _world == null or not _world.is_loaded(_Topo.chunk_of(pos)):
		return
	var state: McBlockState = _world.get_block(pos)
	if state == null or state.is_air():
		return
	var def := state.def()
	if def == null or def.support == &"" or def.support == &"none":
		return
	var anchor := pos + (Vector3i(0, -1, 0) if def.support == &"floor" else Vector3i(0, 1, 0))
	var anchored := false
	var a_state: McBlockState = _world.get_block(anchor)
	if a_state != null and not a_state.is_air():
		var a_def := a_state.def()
		anchored = a_def != null and a_def.hitbox == "full" and not a_def.is_fluid
	if anchored:
		return
	Mc.clock.schedule(1, func() -> void: _break_detached(pos))

func _break_detached(pos: Vector3i) -> void:
	if _world == null:
		return
	var old: McBlockState = _world.get_block(pos)
	if old == null or old.is_air():
		return
	_world.edit(pos, McBlockState.new(), &"entity")
