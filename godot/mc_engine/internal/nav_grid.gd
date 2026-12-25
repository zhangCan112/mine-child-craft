extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const GRID_SIZE := _NavScan.GRID_SIZE
const GRID_CELLS := _NavScan.GRID_CELLS
const GRID_CHUNKS := _NavScan.GRID_CHUNKS
const SCAN_BAND := _NavScan.SCAN_BAND
const PATH_MAX := 64
const WAYPOINT_EPS := 0.3

const _SEC_SHIFT := 4
const _COL_GENERATED := 2

static var _instances: Array = []
static var _shared_world = null
static var _shared_evt_sub: int = -1
static var _live: int = 0

var _e: McEntity = null
var _cache_entry: Dictionary = {}
var _garr := PackedInt32Array()
var _has_grid: bool = false
var _origin := Vector2i.ZERO
var _origin_chunk := Vector2i.ZERO
var _base_y := 0
var _path: Array[Dictionary] = []
var _active := false
var _dirty := true
var _wish_y_nav := false
var _hz_gen: int = -1

var _astar: AStarGrid2D:
	get:
		return _ensure_astar()

var _walk: Dictionary:
	get:
		return _ensure_dicts()["walk"]

var _ground: Dictionary:
	get:
		return _ensure_dicts()["ground"]

var _grid_loaded: Dictionary = {}
var _grid_cells: Array[Vector2i] = []
var _grid_ok := PackedByteArray()

func _init(e: McEntity) -> void:
	_e = e
	if _live == 0:
		_NavScan.reset_caches()
	_live += 1
	_instances.append(self)
	_ensure_listeners()

func dispose() -> void:
	_instances.erase(self)
	if _live > 0:
		_live -= 1
	if _instances.is_empty():
		_release_listeners()

func _mark_dirty(cx: int = 0, cz: int = 0) -> void:
	if cx < _origin_chunk.x or cz < _origin_chunk.y \
			or cx >= _origin_chunk.x + GRID_CHUNKS or cz >= _origin_chunk.y + GRID_CHUNKS:
		return
	if not bool(_grid_loaded.get(Vector2i(cx, cz), false)):
		_dirty = true

static func _ensure_listeners() -> void:
	if Mc.world != null and _shared_world != Mc.world:
		if _shared_world != null and is_instance_valid(_shared_world) \
				and _shared_world.chunk_ready.is_connected(_on_shared_chunk_ready):
			_shared_world.chunk_ready.disconnect(_on_shared_chunk_ready)
		_shared_world = Mc.world
		if not _shared_world.chunk_ready.is_connected(_on_shared_chunk_ready):
			_shared_world.chunk_ready.connect(_on_shared_chunk_ready)
	if _shared_evt_sub < 0 and Mc.events != null:
		_shared_evt_sub = Mc.events.on(&"block_edited", _on_shared_block_edited)

static func _release_listeners() -> void:
	if _shared_world != null and is_instance_valid(_shared_world) \
			and _shared_world.chunk_ready.is_connected(_on_shared_chunk_ready):
		_shared_world.chunk_ready.disconnect(_on_shared_chunk_ready)
	_shared_world = null
	if _shared_evt_sub >= 0 and Mc.events != null:
		Mc.events.off(_shared_evt_sub)
		_shared_evt_sub = -1

static func _on_shared_chunk_ready(cx: int, cz: int) -> void:
	for inst in _instances:
		inst._mark_dirty(cx, cz)

static func _on_shared_block_edited(pos: Vector3i, _old, _new, _cause) -> void:
	var cx: int = pos.x >> _SEC_SHIFT
	var cz: int = pos.z >> _SEC_SHIFT
	for inst in _instances:
		if cx >= inst._origin_chunk.x and cz >= inst._origin_chunk.y \
				and cx < inst._origin_chunk.x + GRID_CHUNKS and cz < inst._origin_chunk.y + GRID_CHUNKS:
			inst._dirty = true

func nav_to(target: Vector3) -> void:
	var fp_from := _Topo.floor_pos(_e.global_position)
	var fp_to := _Topo.floor_pos(target)
	var org_chunk := _Topo.chunk_of(fp_from) - Vector2i.ONE
	var org := Vector2i(org_chunk.x << _SEC_SHIFT, org_chunk.y << _SEC_SHIFT)
	var from := Vector2i(fp_from.x - org.x, fp_from.z - org.y)
	var to := Vector2i(fp_to.x - org.x, fp_to.z - org.y)
	if not (_in_bounds(from) and _in_bounds(to)):
		_fail()
		return
	_refresh()
	if (_e.def == null or _e.def.category != &"aquatic") \
			and bool(_Rule.value(&"nav_3d_enabled")) and _try_nav_3d(target, fp_from):
		return
	var no_g: int = _base_y - SCAN_BAND - 1
	if _garr[to.x + to.y * GRID_SIZE] <= no_g:
		to = _near_walkable(to)
		if to.x < 0:
			_fail()
			return
	var astar := _ensure_astar()
	var ids := astar.get_id_path(from, to)
	if ids.is_empty() or ids.size() > PATH_MAX:
		_fail()
		return
	_path.clear()
	var prev_g := _ground_of(from)
	for id in ids:
		var g := _ground_of(id)
		var jump := false
		if id != from:
			var d := g - prev_g
			if d > 1 or d < -3:
				_fail()
				return
			jump = d == 1
		_path.append({"pos": Vector3(float(_origin.x + id.x) + 0.5, float(g),
			float(_origin.y + id.y) + 0.5), "jump": jump})
		prev_g = g
	if _path.size() <= 1:
		_path.clear()
		_active = false
		_e._wish = Vector3.ZERO
		_e._nav_finish(true)
		return
	_trim_start(fp_from)
	_active = true
	_step()

func stop_nav() -> void:
	_path.clear()
	_active = false
	_set_climb_y(false)
	_e._wish = Vector3.ZERO

func progress() -> void:
	if not _active:
		return
	var p := _e.global_position
	while not _path.is_empty():
		var wp: Dictionary = _path[0]
		var wpos: Vector3 = wp.pos
		var dh := Vector2(p.x - wpos.x, p.z - wpos.z).length()
		if dh < WAYPOINT_EPS and _climb_settled(wp, p, wpos):
			_path.pop_front()
		else:
			break
	if _path.is_empty():
		_active = false
		_set_climb_y(false)
		_e._nav_finish(true)
		return
	_step()

func ahead_cells(n: int) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for i in range(mini(n, _path.size())):
		var wp: Dictionary = _path[i]
		out.append(_Topo.floor_pos(wp.pos))
	return out

func _step() -> void:
	var wp: Dictionary = _path[0]
	var wpos: Vector3 = wp.pos
	var dir := Vector3(wpos.x - _e.global_position.x, 0, wpos.z - _e.global_position.z)
	_e._wish = dir.normalized() if dir.length() > 0 else Vector3.ZERO
	if wp.jump:
		_e._jump_req = true
	_set_climb_y(wp.has("climb") and bool(wp.get("climb", false)))

func _trim_start(fp_from: Vector3i) -> void:
	if _path.size() <= 1:
		return
	var wp0: Dictionary = _path[0]
	if bool(wp0.get("climb", false)) or bool((_path[1] as Dictionary).get("climb", false)):
		return
	var wpos: Vector3 = wp0.pos
	if floori(wpos.x) == fp_from.x and floori(wpos.z) == fp_from.z:
		_path.pop_front()

func _fail() -> void:
	_path.clear()
	_active = false
	_set_climb_y(false)
	_e._wish = Vector3.ZERO
	_e._nav_finish(false)

func _try_nav_3d(target: Vector3, from: Vector3i) -> bool:
	var to := _Topo.floor_pos(target)
	if absi(from.x - to.x) + absi(from.y - to.y) + absi(from.z - to.z) >= PATH_MAX:
		return false
	var ov := _Nav3D.pack_opts(ceili(_e.def.hitbox.y), bool(_e.data.get("can_climb", true)),
		bool(_e.data.get("can_open_doors", false)), _e.def.category == &"aquatic", 16 * 8)
	var p3 := _Nav3D.find_path_packed(from, to, ov)
	if p3.is_empty() or p3.size() > PATH_MAX:
		return false
	if p3.size() <= 1:
		_path.clear()
		_active = false
		_set_climb_y(false)
		_e._wish = Vector3.ZERO
		_e._nav_finish(true)
		return true
	_path = p3
	_trim_start(from)
	_active = true
	_step()
	return true

func _set_climb_y(on: bool) -> void:
	if on:
		_e.data["wish_y"] = float(_Rule.value(&"climb_speed"))
		_wish_y_nav = true
	elif _wish_y_nav:
		_e.data.erase("wish_y")
		_wish_y_nav = false

func _climb_settled(wp: Dictionary, p: Vector3, wpos: Vector3) -> bool:
	if not wp.has("climb") or not bool(wp.get("climb", false)):
		return true
	return absf(p.y - wpos.y) < WAYPOINT_EPS

func _ensure_astar() -> AStarGrid2D:
	if _cache_entry.is_empty():
		return null
	var a_v: Variant = _cache_entry.get("astar")
	if a_v is AStarGrid2D:
		return a_v as AStarGrid2D
	var astar := AStarGrid2D.new()
	astar.region = Rect2i(Vector2i.ZERO, Vector2i(GRID_SIZE, GRID_SIZE))
	astar.cell_size = Vector2(1, 1)
	astar.update()
	var arr: PackedInt32Array = _cache_entry["garr"]
	var no_g: int = int(_cache_entry["no_g"])
	var walk_n: int = int(_cache_entry["walk_n"])
	var wt: PackedByteArray = _cache_entry["wt"]
	if walk_n * 2 >= GRID_CELLS:
		for gz in range(GRID_SIZE):
			var row := gz * GRID_SIZE
			for gx in range(GRID_SIZE):
				if arr[row + gx] <= no_g:
					astar.set_point_solid(Vector2i(gx, gz), true)
				elif wt[row + gx] > 1:
					astar.set_point_weight_scale(Vector2i(gx, gz), float(wt[row + gx]))
	else:
		astar.fill_solid_region(astar.region, true)
		for gz in range(GRID_SIZE):
			var row := gz * GRID_SIZE
			for gx in range(GRID_SIZE):
				if arr[row + gx] > no_g:
					var cell := Vector2i(gx, gz)
					astar.set_point_solid(cell, false)
					if wt[row + gx] > 1:
						astar.set_point_weight_scale(cell, float(wt[row + gx]))
	_cache_entry["astar"] = astar
	return astar

func _ensure_dicts() -> Dictionary:
	if _cache_entry.is_empty():
		return {"walk": {}, "ground": {}}
	if _cache_entry.has("walk"):
		return _cache_entry
	var arr: PackedInt32Array = _cache_entry["garr"]
	var no_g: int = int(_cache_entry["no_g"])
	var walk := {}
	var ground := {}
	for gz in range(GRID_SIZE):
		var row := gz * GRID_SIZE
		for gx in range(GRID_SIZE):
			var gy := arr[row + gx]
			if gy > no_g:
				var cell := Vector2i(gx, gz)
				walk[cell] = true
				ground[cell] = gy
	_cache_entry["walk"] = walk
	_cache_entry["ground"] = ground
	return _cache_entry

func _refresh() -> void:
	var hz_gen: int = _NavScan.sync_hazard()
	if hz_gen != _hz_gen:
		_hz_gen = hz_gen
		_dirty = true
	var fp := _Topo.floor_pos(_e.global_position)
	var c := _Topo.chunk_of(fp)
	var org_chunk := c - Vector2i.ONE
	var org := Vector2i(org_chunk.x << _SEC_SHIFT, org_chunk.y << _SEC_SHIFT)
	var by := fp.y
	if _has_grid and not _dirty and org_chunk == _origin_chunk and by == _base_y and _loaded_state_same():
		return
	_dirty = false
	_origin_chunk = org_chunk
	_origin = org
	_base_y = by
	var hh := ceili(_e.def.hitbox.y)
	var aquatic: bool = _e.def.category == &"aquatic"
	_grid_loaded.clear()
	_grid_cells.clear()
	_grid_ok.clear()
	for dx in range(GRID_CHUNKS):
		for dy in range(GRID_CHUNKS):
			var cc := _origin_chunk + Vector2i(dx, dy)
			var on := _NavScan.column_loaded(cc)
			_grid_loaded[cc] = on
			_grid_cells.append(cc)
			_grid_ok.append(1 if on else 0)
	_cache_entry = _NavScan.scan(hh, aquatic, _origin_chunk, _base_y)
	_garr = _cache_entry["garr"]
	_has_grid = true

func _loaded_state_same() -> bool:
	if _grid_ok.is_empty():
		return false
	var cols_v: Variant = _NavScan.columns_for_world()
	var bound := cols_v is Dictionary
	var cols: Dictionary = cols_v if bound else {}
	for k in range(_grid_cells.size()):
		var ok := false
		if bound:
			var col: _Column = cols.get(_grid_cells[k])
			ok = col != null and col.state >= _COL_GENERATED
		elif Mc.world != null:
			ok = Mc.world.is_loaded(_grid_cells[k])
		if _grid_ok[k] != (1 if ok else 0):
			return false
	return true

func _in_bounds(c: Vector2i) -> bool:
	return c.x >= 0 and c.y >= 0 and c.x < GRID_SIZE and c.y < GRID_SIZE

func _ground_of(cell: Vector2i) -> int:
	if _garr.is_empty():
		return _base_y - SCAN_BAND - 1
	return _garr[cell.x + cell.y * GRID_SIZE]

func _near_walkable(to: Vector2i) -> Vector2i:
	var no_g: int = _base_y - SCAN_BAND - 1
	for r in range(1, 3):
		for dx in range(-r, r + 1):
			for dz in range(-r, r + 1):
				if absi(dx) != r and absi(dz) != r:
					continue
				var cx: int = to.x + dx
				var cz: int = to.y + dz
				if cx >= 0 and cz >= 0 and cx < GRID_SIZE and cz < GRID_SIZE \
						and _garr[cx + cz * GRID_SIZE] > no_g:
					return Vector2i(cx, cz)
	return Vector2i(-1, -1)
