extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")

const GRID_SIZE := 48
const GRID_CELLS := GRID_SIZE * GRID_SIZE
const PATH_MAX := 64
const WAYPOINT_EPS := 0.3
const SCAN_BAND := 8

const GRID_CHUNKS := 3
const _SEC_SHIFT := 4
const _SEC_MASK := 15
const _SEC_ROW := 16
const _SEC_PLANE := 16 * 16
const _COL_GENERATED := 2
const _MIN_Y := _Topo._MIN_Y
const _SEC_COUNT := _Topo._SECTIONS
const _MAX_Y_EXCL := _Topo._MIN_Y + _Topo._WORLD_H

static var _bound_world = null
static var _bound_cols: Dictionary = {}
static var _pal_flags_cache: Dictionary = {}
static var _instances: Array = []
static var _shared_world = null
static var _shared_evt_sub: int = -1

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

var _astar: AStarGrid2D:
	get:
		return _ensure_astar()

var _walk: Dictionary:
	get:
		return _ensure_dicts()["walk"]

var _ground: Dictionary:
	get:
		return _ensure_dicts()["ground"]

static func bind_world(w, cols: Dictionary) -> void:
	_bound_world = w
	_bound_cols = cols
	_pal_flags_cache.clear()
	_Nav3D.bind_world(w, cols)

static func columns_for_world() -> Variant:
	if _bound_world == Mc.world and Mc.world != null:
		return _bound_cols
	return null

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

func _init(e: McEntity) -> void:
	_e = e
	if _live == 0:
		_ground_cache.clear()
		_cell_cache.clear()
		_pal_flags_cache.clear()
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

func _on_block_edited(pos: Vector3i, _old, _new, _cause) -> void:
	var c := _Topo.chunk_of(pos)
	if c.x >= _origin_chunk.x and c.y >= _origin_chunk.y \
			and c.x < _origin_chunk.x + GRID_CHUNKS and c.y < _origin_chunk.y + GRID_CHUNKS:
		_dirty = true

static func invalidate_cell(pos: Vector3i) -> void:
	if _cell_cache.is_empty() and _ground_cache.is_empty():
		return
	var c := Vector2i(pos.x >> _SEC_SHIFT, pos.z >> _SEC_SHIFT)
	if not _is_col_loaded(c):
		return
	var col: Variant = _cell_cache.get(c)
	if col is Dictionary:
		for dy in range(-1, 2):
			(col as Dictionary).erase(Vector3i(pos.x, pos.y + dy, pos.z))
	if not _ground_cache.is_empty():
		_invalidate(c.x, c.y)

static func invalidate_column(cx: int, cz: int) -> void:
	_cell_cache.erase(Vector2i(cx, cz))
	_invalidate(cx, cz)

static func invalidate_all() -> void:
	_ground_cache.clear()
	_cell_cache.clear()
	_pal_flags_cache.clear()

static func _is_col_loaded(c: Vector2i) -> bool:
	if _bound_world == Mc.world and Mc.world != null:
		var col: Variant = _bound_cols.get(c)
		return col != null and col.state >= _COL_GENERATED
	return Mc.world != null and Mc.world.is_loaded(c)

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
			and bool(_Rule.value(&"nav_3d_enabled")) and _try_nav_3d(target):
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

func _try_nav_3d(target: Vector3) -> bool:
	var from := _Topo.floor_pos(_e.global_position)
	var to := _Topo.floor_pos(target)
	if absi(from.x - to.x) + absi(from.y - to.y) + absi(from.z - to.z) >= PATH_MAX:
		return false
	var opts := {
		"entity_height": maxi(ceili(_e.def.hitbox.y), 1),
		"can_climb": bool(_e.data.get("can_climb", true)),
		"can_open_doors": bool(_e.data.get("can_open_doors", false)),
		"aquatic": _e.def.category == &"aquatic",
		"max_nodes": 16 * 8,
	}
	var p3 := _Nav3D.find_path(from, to, opts)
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

static var _ground_cache: Dictionary = {}
static var _cache_world = null
static var _live: int = 0
static var _cell_cache: Dictionary = {}
static var _cell_cache_enabled: bool = true
const _CELL_CACHE_MAX_COLS: int = GRID_SIZE * GRID_SIZE

var _grid_loaded: Dictionary = {}

static func _section_pal_flags(sec) -> PackedByteArray:
	var sid: int = sec.get_instance_id()
	var n: int = sec.pal.size()
	var cached: Variant = _pal_flags_cache.get(sid)
	if cached is PackedByteArray and (cached as PackedByteArray).size() == n:
		return cached as PackedByteArray
	var out := PackedByteArray()
	out.resize(n)
	out[0] = 2
	for i in range(1, n):
		var st: McBlockState = sec.pal[i]
		if st == null or st.is_air():
			out[i] = 2
		else:
			var bd := st.def()
			out[i] = 3 if (bd == null or bd.light_opacity < 15) else 1
	_pal_flags_cache[sid] = out
	return out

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
	if walk_n * 2 >= GRID_CELLS:
		for gz in range(GRID_SIZE):
			var row := gz * GRID_SIZE
			for gx in range(GRID_SIZE):
				if arr[row + gx] <= no_g:
					astar.set_point_solid(Vector2i(gx, gz), true)
	else:
		astar.fill_solid_region(astar.region, true)
		for gz in range(GRID_SIZE):
			var row := gz * GRID_SIZE
			for gx in range(GRID_SIZE):
				if arr[row + gx] > no_g:
					astar.set_point_solid(Vector2i(gx, gz), false)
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
	var key := [_origin_chunk, _base_y, hh]
	if _cache_world != Mc.world:
		_ground_cache.clear()
		_cell_cache.clear()
		_pal_flags_cache.clear()
		_cache_world = Mc.world
	elif _cell_cache.size() > _CELL_CACHE_MAX_COLS:
		_cell_cache.clear()
	_grid_loaded.clear()
	for dx in range(GRID_CHUNKS):
		for dy in range(GRID_CHUNKS):
			var cc := _origin_chunk + Vector2i(dx, dy)
			_grid_loaded[cc] = _is_col_loaded(cc)
	var cx0: int = _origin.x >> _SEC_SHIFT
	var cx1: int = (_origin.x + GRID_SIZE - 1) >> _SEC_SHIFT
	var cz0: int = _origin.y >> _SEC_SHIFT
	var cz1: int = (_origin.y + GRID_SIZE - 1) >> _SEC_SHIFT
	var loaded_snap := {}
	for cx in range(cx0, cx1 + 1):
		for cz in range(cz0, cz1 + 1):
			var sc := Vector2i(cx, cz)
			loaded_snap[sc] = _is_col_loaded(sc)
	var cached_v: Variant = _ground_cache.get(key)
	if cached_v is Dictionary and _snap_matches((cached_v as Dictionary).get("loaded", {}), loaded_snap):
		_cache_entry = cached_v as Dictionary
		_garr = _cache_entry["garr"]
		_has_grid = true
		return
	var no_g: int = _base_y - SCAN_BAND - 1
	var garr := PackedInt32Array()
	garr.resize(GRID_CELLS)
	garr.fill(no_g)
	var walk_n := 0
	var cols_ok: bool = _bound_world == Mc.world and Mc.world != null
	if cols_ok:
		walk_n = _scan_fast(hh, garr)
	else:
		for gz in range(GRID_SIZE):
			var row := gz * GRID_SIZE
			for gx in range(GRID_SIZE):
				var gy := _ground_y(_origin.x + gx, _origin.y + gz, hh)
				if gy > no_g:
					garr[row + gx] = gy
					walk_n += 1
	var entry := {"garr": garr, "no_g": no_g, "walk_n": walk_n, "loaded": loaded_snap}
	_ground_cache[key] = entry
	_cache_entry = entry
	_garr = garr
	_has_grid = true

func _scan_fast(hh: int, garr: PackedInt32Array) -> int:
	var ox: int = _origin.x
	var oz: int = _origin.y
	var cx0: int = ox >> _SEC_SHIFT
	var cx1: int = (ox + GRID_SIZE - 1) >> _SEC_SHIFT
	var cz0: int = oz >> _SEC_SHIFT
	var cz1: int = (oz + GRID_SIZE - 1) >> _SEC_SHIFT
	var y_lo: int = _base_y - SCAN_BAND
	var y_hi: int = _base_y + SCAN_BAND
	var no_g: int = _base_y - SCAN_BAND - 1
	var sy_min: int = maxi(0, (y_lo - 1 - _MIN_Y) >> _SEC_SHIFT)
	var sy_max: int = mini(_SEC_COUNT - 1, (y_hi + hh - 1 - _MIN_Y) >> _SEC_SHIFT)
	var sy_span: int = sy_max - sy_min + 1
	if sy_span <= 0:
		return 0
	var max_x: int = ox + GRID_SIZE - 1
	var max_z: int = oz + GRID_SIZE - 1
	var base_in_world: bool = _base_y >= _MIN_Y and _base_y < _MAX_Y_EXCL
	var base_sy_off: int = ((_base_y - _MIN_Y) >> _SEC_SHIFT) - sy_min if base_in_world else -1
	var base_ly_off: int = ((_base_y - _MIN_Y) & _SEC_MASK) * _SEC_PLANE if base_in_world else 0
	var walk_n := 0
	for cx in range(cx0, cx1 + 1):
		var wx0: int = maxi(ox, cx << _SEC_SHIFT)
		var wx1: int = mini(max_x, (cx << _SEC_SHIFT) + _SEC_MASK)
		for cz in range(cz0, cz1 + 1):
			var cc := Vector2i(cx, cz)
			var col: Variant = _bound_cols.get(cc)
			if col == null or col.state < _COL_GENERATED:
				continue
			var col_cache: Variant = null
			if _cell_cache_enabled:
				col_cache = _cell_cache.get(cc)
				if not (col_cache is Dictionary):
					col_cache = {}
					_cell_cache[cc] = col_cache
			var wz0: int = maxi(oz, cz << _SEC_SHIFT)
			var wz1: int = mini(max_z, (cz << _SEC_SHIFT) + _SEC_MASK)
			if not col.modified:
				var hm_arr: PackedInt32Array = col.heightmap
				var sec_ids_lazy: Array = []
				var sec_pf_lazy: Array = []
				var secs_built := false
				for wz in range(wz0, wz1 + 1):
					var lz: int = wz & _SEC_MASK
					var row_g: int = (wz - oz) * GRID_SIZE - ox
					var z_off: int = _SEC_ROW * lz
					for wx in range(wx0, wx1 + 1):
						var xz: int = (wx & _SEC_MASK) + z_off
						var hm: int = hm_arr[xz]
						if hm > 0:
							if hm < y_lo:
								continue
							if hm <= y_hi:
								garr[row_g + wx] = hm
								walk_n += 1
								continue
						if not secs_built:
							secs_built = true
							sec_ids_lazy.resize(sy_span)
							sec_pf_lazy.resize(sy_span)
							for s in range(sy_span):
								var sec = col.sections[sy_min + s]
								if sec != null:
									sec_ids_lazy[s] = sec.ids
									sec_pf_lazy[s] = _section_pal_flags(sec)
						var gy: int = _scan_column_y(sec_ids_lazy, sec_pf_lazy, sy_min, sy_span, xz, y_lo, y_hi, hh, no_g)
						if gy > no_g:
							garr[row_g + wx] = gy
							walk_n += 1
				continue
			var sec_ids: Array = []
			var sec_pf: Array = []
			sec_ids.resize(sy_span)
			sec_pf.resize(sy_span)
			var any_sec := false
			for s in range(sy_span):
				var sec = col.sections[sy_min + s]
				if sec != null:
					sec_ids[s] = sec.ids
					sec_pf[s] = _section_pal_flags(sec)
					any_sec = true
			if not any_sec:
				continue
			var base_ids: Variant = sec_ids[base_sy_off] if (base_sy_off >= 0 and base_sy_off < sy_span) else null
			var base_pf: Variant = sec_pf[base_sy_off] if base_ids != null else null
			for wz in range(wz0, wz1 + 1):
				var lz: int = wz & _SEC_MASK
				var row_g: int = (wz - oz) * GRID_SIZE - ox
				var z_off: int = _SEC_ROW * lz
				for wx in range(wx0, wx1 + 1):
					var xz: int = (wx & _SEC_MASK) + z_off
					if col_cache != null:
						var bp := Vector3i(wx, _base_y, wz)
						if not (col_cache as Dictionary).has(bp):
							var bf: int = 2 if base_ids == null else (base_pf as PackedByteArray)[(base_ids as PackedByteArray)[xz + base_ly_off]]
							(col_cache as Dictionary)[bp] = bf
					var gy: int = _scan_column_y(sec_ids, sec_pf, sy_min, sy_span, xz, y_lo, y_hi, hh, no_g)
					if gy > no_g:
						garr[row_g + wx] = gy
						walk_n += 1
	return walk_n

static func _scan_column_y(sec_ids: Array, sec_pf: Array, sy_min: int, sy_span: int,
		xz_base: int, y_lo: int, y_hi: int, hh: int, no_g: int) -> int:
	var y: int = y_hi
	while y >= y_lo:
		var yb: int = y - 1
		if yb < _MIN_Y or yb >= _MAX_Y_EXCL:
			y -= 1
			continue
		var sy: int = (yb - _MIN_Y) >> _SEC_SHIFT
		var si: int = sy - sy_min
		var ids_v: Variant = sec_ids[si] if (si >= 0 and si < sy_span) else null
		if ids_v == null:
			y = sy * _SEC_ROW + _MIN_Y
			continue
		var ly: int = (yb - _MIN_Y) & _SEC_MASK
		var f_below: int = (sec_pf[si] as PackedByteArray)[(ids_v as PackedByteArray)[xz_base + ly * _SEC_PLANE]]
		if (f_below & 1) == 0:
			y -= 1
			continue
		for dy in range(hh):
			var yh: int = y + dy
			if yh < _MIN_Y or yh >= _MAX_Y_EXCL:
				continue
			var hsi: int = ((yh - _MIN_Y) >> _SEC_SHIFT) - sy_min
			var h_ids: Variant = sec_ids[hsi] if (hsi >= 0 and hsi < sy_span) else null
			if h_ids == null:
				continue
			var hly: int = (yh - _MIN_Y) & _SEC_MASK
			var hf: int = (sec_pf[hsi] as PackedByteArray)[(h_ids as PackedByteArray)[xz_base + hly * _SEC_PLANE]]
			if (hf & 2) == 0:
				return no_g
		return y
	return no_g

func _loaded_state_same() -> bool:
	for c_v: Variant in _grid_loaded.keys():
		if bool(_grid_loaded[c_v]) != _is_col_loaded(c_v):
			return false
	return not _grid_loaded.is_empty()

static func _snap_matches(a: Dictionary, b: Dictionary) -> bool:
	if a.size() != b.size():
		return false
	for k: Variant in b.keys():
		if not a.has(k) or bool(a[k]) != bool(b[k]):
			return false
	return true

static func _invalidate(cx: int, cz: int) -> void:
	for key_v: Variant in _ground_cache.keys():
		var org: Vector2i = (key_v as Array)[0]
		if cx < org.x or cz < org.y or cx > org.x + GRID_CHUNKS - 1 or cz > org.y + GRID_CHUNKS - 1:
			continue
		_ground_cache.erase(key_v)

func _ground_y(x: int, z: int, hh: int) -> int:
	var y := _base_y + SCAN_BAND
	while y >= _base_y - SCAN_BAND:
		if _cell_flags(x, y - 1, z) & 1 != 0:
			var head_ok := true
			for dy in hh:
				if _cell_flags(x, y + dy, z) & 2 == 0:
					head_ok = false
					break
			if head_ok:
				return y
			return _base_y - SCAN_BAND - 1
		y -= 1
	return _base_y - SCAN_BAND - 1

static func _cell_flags(x: int, y: int, z: int) -> int:
	var c := Vector2i(x >> _SEC_SHIFT, z >> _SEC_SHIFT)
	if not _is_col_loaded(c):
		return 1
	var pos := Vector3i(x, y, z)
	var col: Variant = _cell_cache.get(c) if _cell_cache_enabled else null
	if col is Dictionary:
		var f: Variant = (col as Dictionary).get(pos)
		if f != null:
			return int(f)
	var st := Mc.world.get_block(pos)
	var flags: int = 0 if st.is_air() else 1
	if flags == 0:
		flags = 2
	else:
		var bd := st.def()
		if bd == null or bd.light_opacity < 15:
			flags = 3
	if not _cell_cache_enabled:
		return flags
	if not (col is Dictionary):
		col = {}
		_cell_cache[c] = col
	(col as Dictionary)[pos] = flags
	return flags

func _cell_of(p: Vector3) -> Vector2i:
	var fp := _Topo.floor_pos(p)
	return Vector2i(int(fp.x) - _origin.x, int(fp.z) - _origin.y)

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
