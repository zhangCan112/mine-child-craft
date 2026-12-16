extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")

const GRID_SIZE := 48
const GRID_CELLS := GRID_SIZE * GRID_SIZE
const GRID_CHUNKS := 3
const SCAN_BAND := 8

const _SEC_SHIFT := 4
const _SEC_MASK := 15
const _SEC_ROW := 16
const _SEC_PLANE := 16 * 16
const _COL_GENERATED := 2
const _MIN_Y := _Topo._MIN_Y
const _SEC_COUNT := _Topo._SECTIONS
const _MAX_Y_EXCL := _Topo._MIN_Y + _Topo._WORLD_H
const _SEC_CELLS := _SEC_PLANE * _SEC_ROW

const _F_BLOCK := 1
const _F_PASS := 2
const _F_LETHAL := 4
const _F_FLUID := 8
const _F_SOLID := 16

const _ADJ4: Array[Vector2i] = [
	Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1),
]

const _CELL_CACHE_MAX_COLS: int = GRID_SIZE * GRID_SIZE

static var _bound_world = null
static var _bound_cols: Dictionary = {}
static var _pal_flags_cache: Dictionary = {}
static var _hz_rule = null
static var _hz_ctx = null
static var _hz_gen: int = 0
static var _hz_in_grid: bool = false
static var _hm_ok_cache: Dictionary = {}
static var _ground_cache: Dictionary = {}
static var _cache_world = null
static var _cell_cache: Dictionary = {}
static var _cell_cache_enabled: bool = true
static var _edit_stamp: int = 0

static func bind_world(w, cols: Dictionary) -> void:
	_bound_world = w
	_bound_cols = cols
	_pal_flags_cache.clear()
	_hm_ok_cache.clear()
	_hz_ctx = null
	_Nav3D.bind_world(w, cols)
	_Nav3D.note_world_change()

static func columns_for_world() -> Variant:
	if _bound_world == Mc.world and Mc.world != null:
		return _bound_cols
	return null

static func column_loaded(c: Vector2i) -> bool:
	if _bound_world == Mc.world and Mc.world != null:
		var col: Variant = _bound_cols.get(c)
		return col != null and col.state >= _COL_GENERATED
	return Mc.world != null and Mc.world.is_loaded(c)

static func edit_stamp() -> int:
	return _edit_stamp

static func bump_edit_stamp() -> void:
	_edit_stamp += 1
	_Nav3D.note_world_change()

static func invalidate_cell(pos: Vector3i) -> void:
	bump_edit_stamp()
	var c := Vector2i(pos.x >> _SEC_SHIFT, pos.z >> _SEC_SHIFT)
	_hm_ok_cache.erase(c)
	if _cell_cache.is_empty() and _ground_cache.is_empty():
		return
	if not column_loaded(c):
		return
	var col: Variant = _cell_cache.get(c)
	if col is Dictionary:
		for dy in range(-1, 2):
			(col as Dictionary).erase(Vector3i(pos.x, pos.y + dy, pos.z))
	if not _ground_cache.is_empty():
		_invalidate(c.x, c.y)

static func invalidate_column(cx: int, cz: int) -> void:
	_cell_cache.erase(Vector2i(cx, cz))
	_hm_ok_cache.erase(Vector2i(cx, cz))
	_invalidate(cx, cz)

static func invalidate_all() -> void:
	_ground_cache.clear()
	_cell_cache.clear()
	_pal_flags_cache.clear()
	_hm_ok_cache.clear()
	_Nav3D.note_world_change()

static func reset_caches() -> void:
	_ground_cache.clear()
	_cell_cache.clear()
	_pal_flags_cache.clear()

static func sync_hazard() -> int:
	var hz: Variant = _Rule.value(&"nav_hazard_tags")
	if _hz_ctx != null and is_same(hz, _hz_rule):
		return _hz_gen
	_hz_rule = hz
	_hz_ctx = _Nav3D.hazard_ctx(hz)
	_hz_gen += 1
	_pal_flags_cache.clear()
	_ground_cache.clear()
	_cell_cache.clear()
	_hm_ok_cache.clear()
	return _hz_gen

static func scan(hh: int, aquatic: bool, org_chunk: Vector2i, base_y: int) -> Dictionary:
	sync_hazard()
	var org := Vector2i(org_chunk.x << _SEC_SHIFT, org_chunk.y << _SEC_SHIFT)
	var cx0: int = org.x >> _SEC_SHIFT
	var cx1: int = (org.x + GRID_SIZE - 1) >> _SEC_SHIFT
	var cz0: int = org.y >> _SEC_SHIFT
	var cz1: int = (org.y + GRID_SIZE - 1) >> _SEC_SHIFT
	var loaded_snap := {}
	for cx in range(cx0, cx1 + 1):
		for cz in range(cz0, cz1 + 1):
			var sc := Vector2i(cx, cz)
			loaded_snap[sc] = column_loaded(sc)
	if _cache_world != Mc.world:
		_ground_cache.clear()
		_cell_cache.clear()
		_pal_flags_cache.clear()
		_hm_ok_cache.clear()
		_cache_world = Mc.world
	elif _cell_cache.size() > _CELL_CACHE_MAX_COLS:
		_cell_cache.clear()
		_hm_ok_cache.clear()
	var key := [org_chunk, base_y, hh, aquatic]
	var cached_v: Variant = _ground_cache.get(key)
	if cached_v is Dictionary and _snap_matches((cached_v as Dictionary).get("loaded", {}), loaded_snap):
		return cached_v as Dictionary
	var no_g: int = base_y - SCAN_BAND - 1
	var garr := PackedInt32Array()
	garr.resize(GRID_CELLS)
	garr.fill(no_g)
	var ft := PackedByteArray()
	ft.resize(GRID_CELLS)
	var hz_hi := PackedInt32Array()
	hz_hi.resize(GRID_CELLS)
	hz_hi.fill(_MIN_Y - 1)
	var hz_lo := PackedInt32Array()
	hz_lo.resize(GRID_CELLS)
	hz_lo.fill(_MAX_Y_EXCL)
	var walk_n := 0
	var cols_ok: bool = _bound_world == Mc.world and Mc.world != null
	_hz_in_grid = false
	if cols_ok:
		walk_n = _scan_fast(org, base_y, hh, garr, ft, hz_hi, hz_lo)
	else:
		walk_n = _scan_slow(org, base_y, hh, garr, ft, hz_hi, hz_lo)
	var wt := PackedByteArray()
	wt.resize(GRID_CELLS)
	walk_n -= _prune_unreachable(garr, no_g)
	_weights(hh, no_g, garr, ft, hz_hi, hz_lo, wt, aquatic, _hz_in_grid)
	var entry := {"garr": garr, "no_g": no_g, "walk_n": walk_n, "loaded": loaded_snap, "wt": wt}
	_ground_cache[key] = entry
	return entry

static func _state_flags(st: McBlockState) -> int:
	if st == null or st.is_air():
		return _F_PASS
	var bd := st.def()
	if bd == null:
		return _F_PASS
	var f: int = _F_BLOCK if bd.light_opacity >= 15 else _F_PASS
	if _Nav3D.state_lethal(st, _hz_ctx):
		f |= _F_LETHAL
	if bd.is_fluid:
		f |= _F_FLUID
	elif (f & _F_PASS) != 0 and _Nav3D.state_supports(st, _hz_ctx):
		f |= _F_SOLID
	return f

static func _section_pal_flags(sec) -> PackedByteArray:
	var sid: int = sec.get_instance_id()
	var n: int = sec.pal.size()
	var cached: Variant = _pal_flags_cache.get(sid)
	if cached is PackedByteArray and (cached as PackedByteArray).size() == n:
		return cached as PackedByteArray
	sync_hazard()
	var out := PackedByteArray()
	out.resize(n)
	out[0] = _F_PASS
	for i in range(1, n):
		out[i] = _state_flags(sec.pal[i])
	_pal_flags_cache[sid] = out
	return out

static func _pf_at(sec_ids: Array, sec_pf: Array, sy_min: int, sy_span: int,
		xz_base: int, y: int) -> int:
	if y < _MIN_Y or y >= _MAX_Y_EXCL:
		return _F_PASS
	var si: int = ((y - _MIN_Y) >> _SEC_SHIFT) - sy_min
	if si < 0 or si >= sy_span:
		return _F_PASS
	var ids_v: Variant = sec_ids[si]
	if ids_v == null:
		return _F_PASS
	return (sec_pf[si] as PackedByteArray)[(ids_v as PackedByteArray)[
			xz_base + ((y - _MIN_Y) & _SEC_MASK) * _SEC_PLANE]]

static func _hz_note(hz: Array, y: int) -> void:
	if y > int(hz[0]):
		hz[0] = y
	if y < int(hz[1]):
		hz[1] = y

static func _load_span(col, sy_min: int, sy_span: int, ids: Array, pf: Array) -> bool:
	ids.resize(sy_span)
	pf.resize(sy_span)
	var any := false
	for s in range(sy_span):
		var sec = col.sections[sy_min + s]
		if sec != null:
			ids[s] = sec.ids
			pf[s] = _section_pal_flags(sec)
			any = true
		else:
			ids[s] = null
			pf[s] = null
	return any

static func _hm_trusted(sec_ids: Array, sec_pf: Array, sy_min: int, sy_span: int,
		xz_base: int, hm: int) -> bool:
	var f: int = _pf_at(sec_ids, sec_pf, sy_min, sy_span, xz_base, hm - 1)
	return (f & _F_BLOCK) != 0 and (f & _F_LETHAL) == 0

static func _hm_ok(sec_ids: Array, sec_pf: Array, sy_min: int, sy_span: int,
		xz_base: int, hm: int, hh: int) -> bool:
	var below: int = hm - 1
	if below < _MIN_Y or below >= _MAX_Y_EXCL:
		return false
	var si: int = ((below - _MIN_Y) >> _SEC_SHIFT) - sy_min
	if si < 0 or si >= sy_span:
		return false
	var ids_v: Variant = sec_ids[si]
	if ids_v == null:
		return false
	var ids: PackedByteArray = ids_v
	var pf: PackedByteArray = sec_pf[si]
	var f: int = pf[ids[xz_base + ((below - _MIN_Y) & _SEC_MASK) * _SEC_PLANE]]
	if (f & _F_BLOCK) == 0 or (f & _F_LETHAL) != 0:
		return false
	var solid: int = _F_LETHAL | _F_BLOCK | _F_SOLID
	var top: int = hm + hh
	var y: int = hm
	while y < top:
		if y < _MIN_Y or y >= _MAX_Y_EXCL:
			y += 1
			continue
		var ysi: int = ((y - _MIN_Y) >> _SEC_SHIFT) - sy_min
		if ysi != si:
			if ysi < 0 or ysi >= sy_span or sec_ids[ysi] == null:
				y += 1
				continue
			si = ysi
			ids = sec_ids[si]
			pf = sec_pf[si]
		f = pf[ids[xz_base + ((y - _MIN_Y) & _SEC_MASK) * _SEC_PLANE]]
		if (f & _F_PASS) == 0 or (f & solid) != 0:
			return false
		y += 1
	return true

static func _note(garr: PackedInt32Array, ft: PackedByteArray, hz_hi: PackedInt32Array,
		hz_lo: PackedInt32Array, i: int, gy: int, hz: Array) -> void:
	garr[i] = gy
	ft[i] = int(hz[2])
	hz_hi[i] = int(hz[0])
	hz_lo[i] = int(hz[1])
	if int(hz[0]) > _MIN_Y - 1:
		_hz_in_grid = true

static func _note_hz(hz_hi: PackedInt32Array, hz_lo: PackedInt32Array, i: int, hz: Array) -> void:
	if int(hz[0]) <= _MIN_Y - 1:
		return
	hz_hi[i] = int(hz[0])
	hz_lo[i] = int(hz[1])
	_hz_in_grid = true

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

static func _scan_fast(org: Vector2i, base_y: int, hh: int, garr: PackedInt32Array, ft: PackedByteArray,
		hz_hi: PackedInt32Array, hz_lo: PackedInt32Array) -> int:
	var ox: int = org.x
	var oz: int = org.y
	var cx0: int = ox >> _SEC_SHIFT
	var cx1: int = (ox + GRID_SIZE - 1) >> _SEC_SHIFT
	var cz0: int = oz >> _SEC_SHIFT
	var cz1: int = (oz + GRID_SIZE - 1) >> _SEC_SHIFT
	var y_lo: int = base_y - SCAN_BAND
	var y_hi: int = base_y + SCAN_BAND
	var no_g: int = base_y - SCAN_BAND - 1
	var sy_min: int = maxi(0, (y_lo - 2 - _MIN_Y) >> _SEC_SHIFT)
	var sy_max: int = mini(_SEC_COUNT - 1, (y_hi + hh - 1 - _MIN_Y) >> _SEC_SHIFT)
	var sy_span: int = sy_max - sy_min + 1
	if sy_span <= 0:
		return 0
	var max_x: int = ox + GRID_SIZE - 1
	var max_z: int = oz + GRID_SIZE - 1
	var base_in_world: bool = base_y >= _MIN_Y and base_y < _MAX_Y_EXCL
	var base_sy_off: int = ((base_y - _MIN_Y) >> _SEC_SHIFT) - sy_min if base_in_world else -1
	var base_ly_off: int = ((base_y - _MIN_Y) & _SEC_MASK) * _SEC_PLANE if base_in_world else 0
	var walk_n := 0
	var hz: Array = [_MIN_Y - 1, _MAX_Y_EXCL, _F_PASS]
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
				var lazy_ids: Array = []
				var lazy_pf: Array = []
				var lazy_built := false
				var ok_t: Variant = _hm_ok_cache.get(cc)
				if not (ok_t is Dictionary):
					ok_t = {}
					_hm_ok_cache[cc] = ok_t
				var ok_pair: Variant = (ok_t as Dictionary).get(hh)
				if not (ok_pair is Array and (ok_pair as Array).size() == 2):
					var ok_new := PackedByteArray()
					ok_new.resize(_SEC_CELLS)
					var okh_new := PackedInt32Array()
					okh_new.resize(_SEC_CELLS)
					ok_pair = [ok_new, okh_new]
					(ok_t as Dictionary)[hh] = ok_pair
				var ok: PackedByteArray = (ok_pair as Array)[0]
				var ok_hm: PackedInt32Array = (ok_pair as Array)[1]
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
								var good: int = ok[xz]
								if good == 0 or ok_hm[xz] != hm:
									if not lazy_built:
										lazy_built = true
										_load_span(col, sy_min, sy_span, lazy_ids, lazy_pf)
									good = 1 if _hm_ok(lazy_ids, lazy_pf, sy_min, sy_span, xz, hm, hh) else 2
									ok[xz] = good
									ok_hm[xz] = hm
									(ok_pair as Array)[0] = ok
									(ok_pair as Array)[1] = ok_hm
								if good == 1:
									var gi: int = row_g + wx
									garr[gi] = hm
									ft[gi] = _F_PASS
									walk_n += 1
									continue
						if not lazy_built:
							lazy_built = true
							_load_span(col, sy_min, sy_span, lazy_ids, lazy_pf)
						var gy: int = _scan_column_y(lazy_ids, lazy_pf, sy_min, sy_span, xz,
							y_lo, y_hi, hh, no_g, hz)
						if gy > no_g:
							_note(garr, ft, hz_hi, hz_lo, row_g + wx, gy, hz)
							walk_n += 1
						else:
							_note_hz(hz_hi, hz_lo, row_g + wx, hz)
				continue
			var sec_ids: Array = []
			var sec_pf: Array = []
			if not _load_span(col, sy_min, sy_span, sec_ids, sec_pf):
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
						var bp := Vector3i(wx, base_y, wz)
						if not (col_cache as Dictionary).has(bp):
							var bf: int = _F_PASS if base_ids == null else (base_pf as PackedByteArray)[(base_ids as PackedByteArray)[xz + base_ly_off]]
							(col_cache as Dictionary)[bp] = bf
					var gy: int = _scan_column_y(sec_ids, sec_pf, sy_min, sy_span, xz,
						y_lo, y_hi, hh, no_g, hz)
					if gy > no_g:
						_note(garr, ft, hz_hi, hz_lo, row_g + wx, gy, hz)
						walk_n += 1
					else:
						_note_hz(hz_hi, hz_lo, row_g + wx, hz)
	return walk_n

static func _rests_on(sec_ids: Array, sec_pf: Array, sy_min: int, sy_span: int,
		xz_base: int, y: int) -> bool:
	var f: int = _pf_at(sec_ids, sec_pf, sy_min, sy_span, xz_base, y)
	return (f & (_F_BLOCK | _F_FLUID)) != 0

static func _scan_column_y(sec_ids: Array, sec_pf: Array, sy_min: int, sy_span: int,
		xz_base: int, y_lo: int, y_hi: int, hh: int, no_g: int, hz: Array) -> int:
	hz[0] = _MIN_Y - 1
	hz[1] = _MAX_Y_EXCL
	hz[2] = _F_PASS
	var y: int = y_hi
	var cur_si := -1
	var ids := PackedByteArray()
	var pf := PackedByteArray()
	while y >= y_lo:
		var yb: int = y - 1
		if yb < _MIN_Y or yb >= _MAX_Y_EXCL:
			y -= 1
			continue
		var sy: int = (yb - _MIN_Y) >> _SEC_SHIFT
		var si: int = sy - sy_min
		if si != cur_si:
			if si < 0 or si >= sy_span or sec_ids[si] == null:
				y = sy * _SEC_ROW + _MIN_Y
				continue
			cur_si = si
			ids = sec_ids[si]
			pf = sec_pf[si]
		var ly: int = (yb - _MIN_Y) & _SEC_MASK
		var f_below: int = pf[ids[xz_base + ly * _SEC_PLANE]]
		if (f_below & _F_LETHAL) != 0:
			_hz_note(hz, yb)
			y -= 1
			continue
		if (f_below & _F_BLOCK) == 0:
			var rests: bool = (f_below & _F_SOLID) != 0 \
				and _rests_on(sec_ids, sec_pf, sy_min, sy_span, xz_base, yb - 1)
			if not rests:
				y -= 1
				continue
		var passable := true
		var lethal := false
		for dy in range(hh):
			var hf: int = _pf_at(sec_ids, sec_pf, sy_min, sy_span, xz_base, y + dy)
			if (hf & _F_LETHAL) != 0:
				_hz_note(hz, y + dy)
				lethal = true
				break
			if (hf & _F_PASS) == 0 or (hf & _F_SOLID) != 0:
				passable = false
				break
		if passable and not lethal:
			hz[2] = _pf_at(sec_ids, sec_pf, sy_min, sy_span, xz_base, y)
			return y
		if not lethal:
			return no_g
		y -= 1
	return no_g

static func _scan_slow(org: Vector2i, base_y: int, hh: int, garr: PackedInt32Array, ft: PackedByteArray,
		hz_hi: PackedInt32Array, hz_lo: PackedInt32Array) -> int:
	var y_lo: int = base_y - SCAN_BAND
	var y_hi: int = base_y + SCAN_BAND
	var no_g: int = base_y - SCAN_BAND - 1
	var sy_min: int = maxi(0, (y_lo - 2 - _MIN_Y) >> _SEC_SHIFT)
	var sy_max: int = mini(_SEC_COUNT - 1, (y_hi + hh - 1 - _MIN_Y) >> _SEC_SHIFT)
	var sy_span: int = sy_max - sy_min + 1
	if sy_span <= 0:
		return 0
	var ids_buf: Array = []
	var pf_buf: Array = []
	for s in range(sy_span):
		var ids := PackedByteArray()
		ids.resize(_SEC_CELLS)
		ids_buf.append(ids)
		var pf := PackedByteArray()
		pf.resize(_SEC_ROW + 1)
		pf[0] = _F_PASS
		pf_buf.append(pf)
	var hz: Array = [_MIN_Y - 1, _MAX_Y_EXCL, _F_PASS]
	var walk_n := 0
	for gz in range(GRID_SIZE):
		var z: int = org.y + gz
		for gx in range(GRID_SIZE):
			var x: int = org.x + gx
			var xz: int = (x & _SEC_MASK) + _SEC_ROW * (z & _SEC_MASK)
			for wy in range(y_lo - 2, y_hi + hh):
				if wy < _MIN_Y or wy >= _MAX_Y_EXCL:
					continue
				var s: int = ((wy - _MIN_Y) >> _SEC_SHIFT) - sy_min
				if s < 0 or s >= sy_span:
					continue
				var ly: int = (wy - _MIN_Y) & _SEC_MASK
				var ids: PackedByteArray = ids_buf[s]
				ids[xz + ly * _SEC_PLANE] = ly + 1
				ids_buf[s] = ids
				var pf: PackedByteArray = pf_buf[s]
				pf[ly + 1] = _cell_flags(x, wy, z)
				pf_buf[s] = pf
			var gy: int = _scan_column_y(ids_buf, pf_buf, sy_min, sy_span, xz,
				y_lo, y_hi, hh, no_g, hz)
			if gy > no_g:
				_note(garr, ft, hz_hi, hz_lo, gx + gz * GRID_SIZE, gy, hz)
				walk_n += 1
			else:
				_note_hz(hz_hi, hz_lo, gx + gz * GRID_SIZE, hz)
	return walk_n

static func _near_lethal(gx: int, gz: int, gy: int, hh: int,
		hz_hi: PackedInt32Array, hz_lo: PackedInt32Array) -> bool:
	for d: Vector2i in _ADJ4:
		var nx: int = gx + d.x
		var nz: int = gz + d.y
		if nx < 0 or nz < 0 or nx >= GRID_SIZE or nz >= GRID_SIZE:
			continue
		var j: int = nx + nz * GRID_SIZE
		if hz_hi[j] >= gy - 1 and hz_lo[j] <= gy + hh - 1:
			return true
	return false

static func _prune_unreachable(garr: PackedInt32Array, no_g: int) -> int:
	var removed := PackedByteArray()
	removed.resize(GRID_CELLS)
	var n := 0
	for gz in range(GRID_SIZE):
		for gx in range(GRID_SIZE):
			var i: int = gx + gz * GRID_SIZE
			var g: int = garr[i]
			if g <= no_g:
				continue
			var ok := false
			for d: Vector2i in _ADJ4:
				var nx: int = gx + d.x
				var nz: int = gz + d.y
				if nx < 0 or nz < 0 or nx >= GRID_SIZE or nz >= GRID_SIZE:
					continue
				var ng: int = garr[nx + nz * GRID_SIZE]
				if ng > no_g and ng >= g - 3 and ng <= g + 1:
					ok = true
					break
			if not ok:
				removed[i] = 1
				n += 1
	for gz in range(GRID_SIZE):
		var row: int = gz * GRID_SIZE
		for gx in range(GRID_SIZE):
			if removed[row + gx] != 0:
				garr[row + gx] = no_g
	return n

static func _weights(hh: int, no_g: int, garr: PackedInt32Array, ft: PackedByteArray,
		hz_hi: PackedInt32Array, hz_lo: PackedInt32Array, wt: PackedByteArray,
		aquatic: bool, hazards: bool) -> void:
	for gz in range(GRID_SIZE):
		for gx in range(GRID_SIZE):
			var i: int = gx + gz * GRID_SIZE
			var gy: int = garr[i]
			if gy <= no_g:
				continue
			var w: int = 1
			if not aquatic and (ft[i] & _F_FLUID) != 0:
				w += _Nav3D.COST_WATER
			if hazards and _near_lethal(gx, gz, gy, hh, hz_hi, hz_lo):
				w += _Nav3D.COST_HAZARD_ADJ
			wt[i] = w

static func _cell_flags(x: int, y: int, z: int) -> int:
	sync_hazard()
	var c := Vector2i(x >> _SEC_SHIFT, z >> _SEC_SHIFT)
	if not column_loaded(c):
		return _F_BLOCK
	var pos := Vector3i(x, y, z)
	var col: Variant = _cell_cache.get(c) if _cell_cache_enabled else null
	if col is Dictionary:
		var f: Variant = (col as Dictionary).get(pos)
		if f != null:
			return int(f)
	var flags: int = _state_flags(Mc.world.get_block(pos))
	if not _cell_cache_enabled:
		return flags
	if not (col is Dictionary):
		col = {}
		_cell_cache[c] = col
	(col as Dictionary)[pos] = flags
	return flags
