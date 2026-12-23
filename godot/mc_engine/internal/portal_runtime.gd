extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Portal := preload("res://mc_engine/internal/portal_engine.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const _UP: Vector3i = Vector3i(0, 1, 0)
const _DOWN: Vector3i = Vector3i(0, -1, 0)
const _X: Vector3i = Vector3i(1, 0, 0)
const _Z: Vector3i = Vector3i(0, 0, 1)
const _AROUND: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1),
	Vector3i(0, 1, 0), Vector3i(0, -1, 0),
]
const _READY_FRAMES: int = 1000
const _DIRTY_CAP: int = 1000
const _PORTAL_W: int = 4
const _PORTAL_H: int = 4 + 1
const _CELL_MID: Vector3 = Vector3(0.5, 0, 0.5)

var _world = null

var _dirty: Dictionary = {}

var _stay_cell: Vector3i = Vector3i.ZERO

var _stay_ticks: int = 0

var _cooldown: int = 0

var _busy: bool = false

var _seq: int = 0

func _init(p_world = null) -> void:
	_world = p_world

func clear() -> void:
	_seq += 1
	_dirty.clear()
	_stay_ticks = 0
	_cooldown = 0
	_busy = false

func wake(pos: Vector3i) -> void:
	if _dirty.size() >= _DIRTY_CAP:
		return
	_dirty[pos] = true

func wake_around(pos: Vector3i) -> void:
	wake(pos)
	for off: Vector3i in _AROUND:
		wake(pos + off)

func in_cooldown() -> bool:
	return _cooldown > 0

func is_busy() -> bool:
	return _busy

func stay_ticks() -> int:
	return _stay_ticks

static func _rule_id(key: StringName) -> StringName:
	var v: Variant = _Rule.value(key)
	if (v is String or v is StringName) and String(v) != "":
		return StringName(String(v))
	return &""

static func portal_id() -> StringName:
	return _rule_id(&"portal_block")

static func end_portal_id() -> StringName:
	return _rule_id(&"end_portal_block")

static func _passable(st: McBlockState) -> bool:
	if st == null or st.is_air():
		return true
	var d: McBlockDef = st.def()
	return d != null and d.is_replaceable

static func try_ignite(pl: McPlayer, hit: McRayHit) -> bool:
	if pl == null or Mc.world == null or hit == null or hit.hit_kind != &"block" \
			or hit.block == null or hit.normal == Vector3.ZERO:
		return false
	var igniter := _rule_id(&"portal_igniter_item")
	var pid := portal_id()
	if igniter == &"" or pid == &"" or not Mc.blocks.has(pid):
		return false
	var stack: McStack = pl.inventory.get_slot(pl.selected_slot)
	if stack == null or stack.is_empty() or stack.item_id != igniter:
		return false
	if not _Portal.is_frame_state(hit.block):
		return false
	var cell: Vector3i = hit.block_pos + Vector3i(int(hit.normal.x), int(hit.normal.y), int(hit.normal.z))
	if not Mc.world.is_loaded(Mc.world.chunk_of(cell)) or not _passable(Mc.world.get_block(cell)):
		return false
	for axis: StringName in [&"x", &"z"]:
		var res: Dictionary = _Portal.detect_nether_frame(cell, axis)
		if bool(res.get("ok", false)):
			return fill_nether(res, axis, pid) > 0
	return false

static func fill_nether(res: Dictionary, axis: StringName, pid: StringName) -> int:
	if not Mc.blocks.has(pid) or not res.has("min") or not res.has("max"):
		return 0
	var min_p: Vector3i = res["min"]
	var max_p: Vector3i = res["max"]
	var st: McBlockState = Mc.blocks.state(pid, {&"axis": String(axis)})
	var x0: int = min_p.x + (0 if min_p.x == max_p.x else 1)
	var x1: int = max_p.x - (0 if min_p.x == max_p.x else 1)
	var z0: int = min_p.z + (0 if min_p.z == max_p.z else 1)
	var z1: int = max_p.z - (0 if min_p.z == max_p.z else 1)
	var n := 0
	for x in range(x0, x1 + 1):
		for y in range(min_p.y + 1, max_p.y):
			for z in range(z0, z1 + 1):
				var cell := Vector3i(x, y, z)
				if not _passable(Mc.world.get_block(cell)):
					continue
				if Mc.world.edit(cell, st, &"entity"):
					n += 1
	return n

static func fill_end(center: Vector3i, eid: StringName) -> int:
	if not Mc.blocks.has(eid):
		return 0
	var st: McBlockState = Mc.blocks.state(eid)
	var n := 0
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var cell: Vector3i = center + Vector3i(dx, 0, dz)
			if not _passable(Mc.world.get_block(cell)):
				continue
			if Mc.world.edit(cell, st, &"entity"):
				n += 1
	return n

func process_tick() -> void:
	if _world == null:
		return
	_drain_dirty()
	if _cooldown > 0:
		_cooldown -= 1
	if _busy:
		return
	var pl: McPlayer = Mc.game.player if Mc.game != null else null
	if pl == null or not is_instance_valid(pl) or pl.health <= 0:
		return
	var pid := portal_id()
	var eid := end_portal_id()
	if pid == &"" and eid == &"":
		return
	var feet: Vector3i = _Topo.floor_pos(pl.global_position)
	var head: Vector3i = _Topo.floor_pos(pl.global_position + Vector3.UP)
	var in_nether := _touches(feet, head, pid)
	var in_end := _touches(feet, head, eid)
	if not in_nether and not in_end:
		_stay_ticks = 0
		return
	if _cooldown > 0:
		return
	var cell := feet
	if not _is_id(_world.get_block(feet), pid) and not _is_id(_world.get_block(feet), eid):
		cell = head
	if cell != _stay_cell:
		_stay_cell = cell
		_stay_ticks = 0
	_stay_ticks += 1
	var need := 1
	if not in_end:
		need = maxi(int(_Rule.value(&"portal_stay_ticks")), 1)
	if _stay_ticks < need:
		return
	_stay_ticks = 0
	if in_end:
		_travel_end(pl)
	else:
		_travel_nether(pl, cell)

func _drain_dirty() -> void:
	if _dirty.is_empty():
		return
	var batch: Dictionary = _dirty
	_dirty = {}
	var pid := portal_id()
	var frame_tag := _rule_id(&"end_portal_frame_tag")
	for pos_v: Variant in batch.keys():
		var pos: Vector3i = pos_v
		if not _world.is_loaded(_world.chunk_of(pos)):
			continue
		var st: McBlockState = _world.get_block(pos)
		if st == null or st.is_air():
			continue
		if pid != &"" and st.def_id == pid:
			_check_portal(pos, st)
			continue
		if frame_tag == &"":
			continue
		var def: McBlockDef = st.def()
		if def != null and def.tags.has(frame_tag):
			_check_end_frame(pos)

func _check_portal(pos: Vector3i, st: McBlockState) -> void:
	var axis_v: Variant = st.get_prop(&"axis")
	var along: Vector3i = _Z
	if axis_v is String and String(axis_v) == "x":
		along = _X
	for off: Vector3i in [along, -along, _UP, _DOWN]:
		var nb: McBlockState = _world.get_block(pos + off)
		if nb != null and (nb.def_id == st.def_id or _Portal.is_frame_state(nb)):
			continue
		_world.edit(pos, McBlockState.new(), &"pack")
		return

func _check_end_frame(pos: Vector3i) -> void:
	var eid := end_portal_id()
	if eid == &"":
		return
	var seen: Dictionary = {}
	for sgn: int in [-2, 2]:
		for d: int in [-1, 0, 1]:
			_try_end_center(pos + Vector3i(-sgn, 0, -d), eid, seen)
			_try_end_center(pos + Vector3i(-d, 0, -sgn), eid, seen)

func _try_end_center(center: Vector3i, eid: StringName, seen: Dictionary) -> void:
	if seen.has(center) or _is_id(_world.get_block(center), eid):
		return
	seen[center] = true
	if not _world.is_loaded(_world.chunk_of(center)):
		return
	if _Portal.is_end_portal_ready(center):
		fill_end(center, eid)

func _touches(feet: Vector3i, head: Vector3i, id: StringName) -> bool:
	if id == &"":
		return false
	return _is_id(_world.get_block(feet), id) or _is_id(_world.get_block(head), id)

func _is_id(st: McBlockState, id: StringName) -> bool:
	return st != null and st.def_id == id

func _travel_nether(pl: McPlayer, cell: Vector3i) -> void:
	var links_v: Variant = _Rule.value(&"portal_links")
	if not (links_v is Dictionary):
		return
	var links: Dictionary = links_v
	var from: StringName = _world.current_layer()
	var to_v: Variant = links.get(String(from), links.get(from, null))
	if not ((to_v is String or to_v is StringName) and String(to_v) != ""):
		return
	var to := StringName(String(to_v))
	var seq := _begin()
	var dest: Vector3 = _Portal.map_nether_pos(Vector3(cell) + _CELL_MID, from, to)
	var top: float = float(_Topo._MIN_Y + _Topo._WORLD_H - 2)
	dest.y = clampf(dest.y, float(_Topo._MIN_Y + 1), top)
	if not _world.switch_layer(to):
		_busy = false
		return
	pl.teleport(dest)
	if await _settle(seq, dest):
		var spot := _find_portal(dest, portal_id())
		if spot == Vector3.INF:
			spot = _build_portal(dest)
		_arrive(pl, spot)
		_busy = false

func _travel_end(pl: McPlayer) -> void:
	var dest_layer := _rule_id(&"end_portal_layer")
	if dest_layer == &"":
		return
	var from: StringName = _world.current_layer()
	var to: StringName = dest_layer
	var dest: Vector3 = Vector3.INF
	if from == dest_layer:
		to = _LayerDefs.root()
		dest = _world.spawn_point
	else:
		var entry_v: Variant = _Rule.value(&"end_entry")
		if entry_v is Array and (entry_v as Array).size() >= 3:
			var entry: Array = entry_v
			dest = Vector3(float(entry[0]), float(entry[1]), float(entry[2]))
	if not dest.is_finite():
		return
	var seq := _begin()
	if not _world.switch_layer(to):
		_busy = false
		return
	pl.teleport(dest)
	if await _settle(seq, dest):
		var y := _find_ground(dest)
		if y > _Topo._MIN_Y:
			dest.y = float(y) + 1.0
		_arrive(pl, dest)
		_busy = false

func _begin() -> int:
	_busy = true
	_stay_ticks = 0
	return _seq

func _arrive(pl: McPlayer, spot: Vector3) -> void:
	pl.teleport(spot)
	_cooldown = maxi(int(_Rule.value(&"portal_cooldown_ticks")), 1)

func _settle(seq: int, dest: Vector3) -> bool:
	var radius: int = int(_world._view_radius)
	if radius > 0:
		_world.stream_around(dest, radius)
	await _await_ready(dest, seq)
	if not is_instance_valid(_world) or seq != _seq:
		_busy = false
		return false
	return true

func _await_ready(pos: Vector3, seq: int) -> void:
	if _world._streamer == null or not _world.is_inside_tree():
		return
	var col = _world._column_at(_world.chunk_of(_Topo.floor_pos(pos)))
	if col != null and col.state >= _Column._READY:
		return
	var done := [false, false]
	var sig: Signal = _world.ready_at(pos)
	sig.connect(func(ok: bool) -> void:
		done[0] = true
		done[1] = ok, CONNECT_ONE_SHOT)
	var frames := 0
	while not done[0] and frames < _READY_FRAMES and seq == _seq:
		await _world.get_tree().process_frame
		frames += 1

func _find_portal(center: Vector3, pid: StringName) -> Vector3:
	var r := int(_Rule.value(&"portal_search_radius"))
	if pid == &"" or r <= 0:
		return Vector3.INF
	var px := int(floor(center.x))
	var pz := int(floor(center.z))
	var c0: Vector2i = _world.chunk_of(Vector3i(px - r, 0, pz - r))
	var c1: Vector2i = _world.chunk_of(Vector3i(px + r, 0, pz + r))
	var best := Vector3.INF
	var best_d := -1.0
	for cx in range(c0.x, c1.x + 1):
		for cz in range(c0.y, c1.y + 1):
			var col = _world._column_at(Vector2i(cx, cz))
			if col == null or col.state < _Column._GENERATED:
				continue
			for pos: Vector3i in _portal_cells(col, pid):
				var d := Vector3(pos).distance_squared_to(center)
				if best_d >= 0 and d >= best_d:
					continue
				best_d = d
				best = Vector3(pos)
	if best == Vector3.INF:
		return best
	while _is_id(_world.get_block(Vector3i(best) + _DOWN), pid):
		best.y -= 1.0
	return Vector3(best.x + 0.5, best.y, best.z + 0.5)

func _portal_cells(col, pid: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for sy in range(col.sections.size()):
		var sec = col.sections[sy]
		if sec == null:
			continue
		var idx := -1
		for i in range(1, sec.pal.size()):
			var ps: McBlockState = sec.pal[i]
			if ps != null and ps.def_id == pid:
				idx = i
				break
		if idx < 0:
			continue
		var ids: PackedByteArray = sec.ids
		var base_y: int = _Topo._MIN_Y + (sy << 4)
		for i in range(ids.size()):
			if ids[i] != idx:
				continue
			out.append(Vector3i((col.cx << 4) + (i & 15), base_y + (i >> 8), (col.cz << 4) + ((i >> 4) & 15)))
	return out

func _build_portal(dest: Vector3) -> Vector3:
	var frame_id := _rule_id(&"portal_frame_block")
	var pid := portal_id()
	if frame_id == &"" or pid == &"" or not Mc.blocks.has(frame_id) or not Mc.blocks.has(pid):
		return dest
	var y := _find_ground(dest)
	if y <= _Topo._MIN_Y or y + _PORTAL_H >= _Topo._MIN_Y + _Topo._WORLD_H:
		return dest
	var bx := int(floor(dest.x)) - 1
	var bz := int(floor(dest.z))
	var frame: McBlockState = Mc.blocks.state(frame_id)
	var inner: McBlockState = Mc.blocks.state(pid, {&"axis": "x"})
	for x in range(bx, bx + _PORTAL_W):
		for yy in range(y, y + _PORTAL_H):
			var edge: bool = x == bx or x == bx + _PORTAL_W - 1 or yy == y or yy == y + _PORTAL_H - 1
			_world.edit(Vector3i(x, yy, bz), frame if edge else inner, &"pack")
	for x in range(bx + 1, bx + _PORTAL_W - 1):
		for dz: int in [-1, 1]:
			var foot: Vector3i = Vector3i(x, y, bz + dz)
			if not _solid(_world.get_block(foot)):
				_world.edit(foot, frame, &"pack")
			for yy in range(1, _PORTAL_H - 1):
				var cell: Vector3i = Vector3i(x, y + yy, bz + dz)
				if not _passable(_world.get_block(cell)):
					_world.edit(cell, McBlockState.new(), &"pack")
	return Vector3(float(bx + 1) + 0.5, float(y + 1), float(bz) + 0.5)

func _find_ground(at: Vector3) -> int:
	var x := int(floor(at.x))
	var z := int(floor(at.z))
	var lo: int = _Topo._MIN_Y
	var hi: int = _Topo._MIN_Y + _Topo._WORLD_H - _PORTAL_H
	var y0 := clampi(int(floor(at.y)), lo, hi)
	for step in range(0, hi - lo + 1):
		for cand: int in [y0 + step, y0 - step]:
			if cand < lo or cand > hi:
				continue
			if step > 0 and cand == y0:
				continue
			if _ground_ok(x, cand, z):
				return cand
	return lo - 1

func _ground_ok(x: int, y: int, z: int) -> bool:
	var base: Vector3i = Vector3i(x, y, z)
	if not _world.is_loaded(_world.chunk_of(base)) or not _solid(_world.get_block(base)):
		return false
	for yy in range(1, _PORTAL_H):
		if not _passable(_world.get_block(base + Vector3i(0, yy, 0))):
			return false
	return true

func _solid(st: McBlockState) -> bool:
	if st == null or st.is_air():
		return false
	var d: McBlockDef = st.def()
	return d != null and d.hitbox == "full" and not d.is_fluid
