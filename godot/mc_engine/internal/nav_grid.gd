extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")

const GRID_SIZE := 48
const PATH_MAX := 64
const WAYPOINT_EPS := 0.3
const SCAN_BAND := 8

const GRID_CHUNKS := 3

var _e: McEntity = null
var _astar: AStarGrid2D = null
var _walk: Dictionary = {}
var _ground: Dictionary = {}
var _origin := Vector2i.ZERO
var _base_y := 0
var _path: Array[Dictionary] = []
var _active := false
var _dirty := true
var _evt_sub := -1
var _wish_y_nav := false

func _init(e: McEntity) -> void:
	_e = e
	if _live == 0:
		_ground_cache.clear()
		_cell_cache.clear()
	_live += 1
	if Mc.world != null:
		Mc.world.chunk_ready.connect(_mark_dirty)
	if Mc.events != null:
		_evt_sub = Mc.events.on(&"block_edited", _on_block_edited)

func dispose() -> void:
	if _live > 0:
		_live -= 1
	if Mc.world != null and Mc.world.chunk_ready.is_connected(_mark_dirty):
		Mc.world.chunk_ready.disconnect(_mark_dirty)
	if _evt_sub >= 0 and Mc.events != null:
		Mc.events.off(_evt_sub)
		_evt_sub = -1

func _mark_dirty(cx: int = 0, cz: int = 0) -> void:
	if cx < _origin.x or cz < _origin.y or cx >= _origin.x + GRID_CHUNKS or cz >= _origin.y + GRID_CHUNKS:
		return
	if not bool(_grid_loaded.get(Vector2i(cx, cz), false)):
		_dirty = true

func _on_block_edited(pos: Vector3i, _old, _new, _cause) -> void:
	var c := _Topo.chunk_of(pos)
	if c.x >= _origin.x and c.y >= _origin.y and c.x < _origin.x + GRID_CHUNKS and c.y < _origin.y + GRID_CHUNKS:
		_dirty = true

static func invalidate_cell(pos: Vector3i) -> void:
	var c := Vector2i(pos.x >> 4, pos.z >> 4)
	if not Mc.world.is_loaded(c):
		return
	var col: Variant = _cell_cache.get(c)
	if col is Dictionary:
		for dy in range(-1, 2):
			(col as Dictionary).erase(Vector3i(pos.x, pos.y + dy, pos.z))
	_invalidate(c.x, c.y)

static func invalidate_column(cx: int, cz: int) -> void:
	_cell_cache.erase(Vector2i(cx, cz))
	_invalidate(cx, cz)

static func invalidate_all() -> void:
	_ground_cache.clear()
	_cell_cache.clear()

func nav_to(target: Vector3) -> void:
	_refresh()
	var from := _cell_of(_e.global_position)
	var to := _cell_of(target)
	if not (_in_bounds(from) and _in_bounds(to)):
		_fail()
		return
	if (_e.def == null or _e.def.category != &"aquatic") \
			and bool(_Rule.value(&"nav_3d_enabled")) and _try_nav_3d(target):
		return
	if not (_walk.get(to, false)):
		to = _near_walkable(to)
		if to.x < 0:
			_fail()
			return
	var ids := _astar.get_id_path(from, to)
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

func _fail() -> void:
	_path.clear()
	_active = false
	_set_climb_y(false)
	_e._wish = Vector3.ZERO
	_e._nav_finish(false)

func _try_nav_3d(target: Vector3) -> bool:
	var from := _Topo.floor_pos(_e.global_position)
	var to := _Topo.floor_pos(target)
	var opts := {
		"entity_height": maxi(ceili(_e.def.hitbox.y), 1),
		"can_climb": bool(_e.data.get("can_climb", true)),
		"can_open_doors": bool(_e.data.get("can_open_doors", false)),
		"aquatic": _e.def.category == &"aquatic",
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

func _refresh() -> void:
	var c := _Topo.chunk_of(_Topo.floor_pos(_e.global_position))
	var org := c - Vector2i.ONE
	var by := _Topo.floor_pos(_e.global_position).y
	if _astar != null and not _dirty and org == _origin and by == _base_y and _loaded_state_same():
		return
	_dirty = false
	_origin = org
	_base_y = by
	var hh := ceili(_e.def.hitbox.y)
	var key := [_origin, _base_y, hh]
	if _cache_world != Mc.world:
		_ground_cache.clear()
		_cell_cache.clear()
		_cache_world = Mc.world
	elif _cell_cache.size() > _CELL_CACHE_MAX_COLS:
		_cell_cache.clear()
	var unloaded := {}
	for dx in range(GRID_CHUNKS):
		for dy in range(GRID_CHUNKS):
			var cc := _origin + Vector2i(dx, dy)
			var ld := Mc.world.is_loaded(cc)
			_grid_loaded[cc] = ld
			if not ld:
				unloaded[cc] = true
	var ground_v: Variant = _ground_cache.get(key)
	if ground_v is Dictionary and not _unloaded_still((ground_v as Dictionary).get("unloaded", {})):
		ground_v = null
	if not (ground_v is Dictionary):
		var ground := {}
		for gx in GRID_SIZE:
			for gz in GRID_SIZE:
				ground[Vector2i(gx, gz)] = _ground_y(_origin.x + gx, _origin.y + gz, hh)
		ground_v = {"ground": ground, "unloaded": unloaded}
		_ground_cache[key] = ground_v
	var ground: Dictionary = (ground_v as Dictionary)["ground"]
	_astar = AStarGrid2D.new()
	_astar.region = Rect2i(Vector2i.ZERO, Vector2i(GRID_SIZE, GRID_SIZE))
	_astar.cell_size = Vector2(1, 1)
	_astar.update()
	_walk.clear()
	_ground.clear()
	for gx in GRID_SIZE:
		for gz in GRID_SIZE:
			var cell := Vector2i(gx, gz)
			if int(ground[cell]) <= _base_y - SCAN_BAND - 1:
				_walk[cell] = false
				_astar.set_point_solid(cell, true)
				continue
			_walk[cell] = true
			_ground[cell] = ground[cell]

func _loaded_state_same() -> bool:
	for c_v: Variant in _grid_loaded.keys():
		if bool(_grid_loaded[c_v]) != Mc.world.is_loaded(c_v):
			return false
	return not _grid_loaded.is_empty()

static func _unloaded_still(unloaded: Dictionary) -> bool:
	for c_v: Variant in unloaded.keys():
		if Mc.world.is_loaded(c_v):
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
	var c := Vector2i(x >> 4, z >> 4)
	if not Mc.world.is_loaded(c):
		return 1
	var pos := Vector3i(x, y, z)
	var col: Variant = _cell_cache.get(c) if _cell_cache_enabled else null
	if col is Dictionary:
		var f: Variant = (col as Dictionary).get(pos)
		if f != null:
			return int(f)
	var st := Mc.world.get_block(Vector3i(x, y, z))
	var flags: int = 0 if st.is_air() else 1
	if flags == 0:
		flags = 2
	else:
		var bd := Mc.blocks.get_def(st.def_id)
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
	return int(_ground.get(cell, _base_y - SCAN_BAND - 1))

func _near_walkable(to: Vector2i) -> Vector2i:
	for r in range(1, 3):
		for dx in range(-r, r + 1):
			for dz in range(-r, r + 1):
				if absi(dx) != r and absi(dz) != r:
					continue
				var cell := to + Vector2i(dx, dz)
				if _walk.get(cell, false):
					return cell
	return Vector2i(-1, -1)
