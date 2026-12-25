extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Rules := preload("res://mc_engine/internal/rule_defaults.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")

const MAX_LEVEL := 15
const _YIELD_EVERY := 64
const _DIRS6 := [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
	Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
const _DX6: Array[int] = [1, -1, 0, 0, 0, 0]
const _DY6: Array[int] = [0, 0, 1, -1, 0, 0]
const _DZ6: Array[int] = [0, 0, 0, 0, 1, -1]
const _HORIZ_DI: Array[int] = [0, 1, 4, 4 + 1]
const _SNAP_KEY := &"_light_snap_block"
const _GRID_SLOTS := 3 * 3 * Column._SECTION_COUNT
const _CENTER_CI := 4
const _S_Z := 6
const _S_Y := 6 + 6
const _M_XZ := 64 - 1
const _SPAN_XZ := 16 * 3
const _C_HI := 16 + 15

class _LightBuf extends RefCounted:
	var data := PackedByteArray()

static func pal_opacity(sec) -> PackedByteArray:
	var out := PackedByteArray()
	var n: int = sec.pal.size()
	out.resize(n)
	for i in range(1, n):
		var st: McBlockState = sec.pal[i]
		var d := st.def()
		if d == null:
			d = Mc.blocks.get_def(st.def_id)
		out[i] = d.light_opacity
	return out

static func _partial_rules() -> Dictionary:
	var v: Variant = _Rules.read(&"opacity_partial", {})
	return v if v is Dictionary else {}

static func _state_op(state: McBlockState, dir: int, tab: Dictionary) -> int:
	if state == null or state.is_air():
		return 0
	var d := state.def()
	if d == null:
		return MAX_LEVEL
	if d.light_opacity < MAX_LEVEL:
		return d.light_opacity
	if d.hitbox == "full" or tab.is_empty():
		return MAX_LEVEL
	var v: Variant = tab.get(String(d.id), tab.get(d.id, null))
	if not (v is Array):
		return MAX_LEVEL
	var arr: Array = v
	if dir < 0 or dir >= arr.size():
		return MAX_LEVEL
	var e: Variant = arr[dir]
	if not (e is int) and not (e is float):
		return MAX_LEVEL
	return clampi(int(e), 0, MAX_LEVEL)

static func opacity_dir(state: McBlockState, dir: int) -> int:
	if dir < 0 or dir >= 6:
		return opacity(state)
	return _state_op(state, dir, _partial_rules())

static func _pal_dir_table(sec, dir: int, tab: Dictionary) -> PackedByteArray:
	var out := PackedByteArray()
	var n: int = sec.pal.size()
	out.resize(n)
	for i in range(1, n):
		out[i] = _state_op(sec.pal[i], dir, tab)
	return out

static func _pal_dirs_with(sec, tab: Dictionary) -> Array:
	var out: Array = []
	out.resize(6)
	if tab.is_empty():
		var shared := pal_opacity(sec)
		for d in range(6):
			out[d] = shared
		return out
	for d in range(6):
		out[d] = _pal_dir_table(sec, d, tab)
	return out

static func pal_dirs(sec) -> Array:
	return _pal_dirs_with(sec, _partial_rules())

static func _pal_table_with(sec, dir: int, tab: Dictionary) -> PackedByteArray:
	if tab.is_empty():
		return pal_opacity(sec)
	return _pal_dir_table(sec, dir, tab)

static func _pal_table(sec, dir: int) -> PackedByteArray:
	return _pal_table_with(sec, dir, _partial_rules())

class _SkyApplyState extends RefCounted:
	var col = null
	var lvls := PackedInt32Array()
	var sy: int = 0
	var done: bool = false
	var all_zero: bool = false
	var ptab: Dictionary = {}

static func sky_apply(col) -> void:
	var st := sky_apply_new(col)
	while sky_apply_step(st, false):
		pass

static func sky_apply_new(col) -> _SkyApplyState:
	var st := _SkyApplyState.new()
	st.col = col
	st.lvls.resize(WorldTopology._SECTION * WorldTopology._SECTION)
	st.lvls.fill(MAX_LEVEL)
	st.sy = Column._SECTION_COUNT - 1
	st.ptab = _partial_rules()
	return st

static func sky_apply_step(st: _SkyApplyState, allow_yield: bool) -> bool:
	if st.done:
		return false
	while st.sy >= 0:
		var sec = st.col.section_at(st.sy)
		if sec != null:
			sec.sky.fill(0)
			if not st.all_zero:
				var op := _pal_table_with(sec, 3, st.ptab)
				var ids: PackedByteArray = sec.ids
				var any_lit := false
				for z in range(16):
					var z_row: int = 16 * z
					for x in range(16):
						var ci: int = x + z_row
						var lvl: int = st.lvls[ci]
						if lvl == 0:
							continue
						var idx: int = ci + 15 * 16 * 16
						for _k in range(16):
							var o: int = op[ids[idx]]
							if o >= MAX_LEVEL:
								lvl = 0
								break
							lvl = maxi(0, lvl - o)
							if lvl == 0:
								break
							sec.sky[idx] = lvl
							idx -= 16 * 16
						st.lvls[ci] = lvl
						if lvl > 0:
							any_lit = true
				if not any_lit:
					st.all_zero = true
		st.sy -= 1
		if allow_yield and _FrameScheduler.should_yield():
			return true
	st.done = true
	return false

static func _sec_sky_all_zero(sec) -> bool:
	var a64: PackedInt64Array = (sec.sky as PackedByteArray).to_int64_array()
	for w in range(a64.size()):
		if a64[w] != 0:
			return false
	return true

static func _sky_recolumn_fast(col, lx: int, lz: int, diffs: Array, op_tabs: Array,
		zero_sky: PackedByteArray = PackedByteArray()) -> Dictionary:
	var changed: Dictionary = {}
	var lvl := MAX_LEVEL
	var xz: int = lx + 16 * lz
	var wx: int = col.cx * 16 + lx
	var wz: int = col.cz * 16 + lz
	var top: int = -1
	var found_top := false
	var has_zs: bool = zero_sky.size() == Column._SECTION_COUNT
	for sy in range(Column._SECTION_COUNT - 1, -1, -1):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var wy_base: int = WorldTopology._MIN_Y + sy * 16
		var any := false
		if found_top and lvl == 0:
			if has_zs and zero_sky[sy] == 1:
				continue
			var sky_arr: PackedByteArray = sec.sky
			for ly0 in range(15, -1, -1):
				var i0: int = xz + ly0 * 16 * 16
				var old0: int = sky_arr[i0]
				if old0 != 0:
					diffs.append([Vector3i(wx, wy_base + ly0, wz), old0, 0])
					sec.sky[i0] = 0
					any = true
			if any:
				changed[sy] = true
			continue
		var op: PackedByteArray = op_tabs[sy]
		var ids: PackedByteArray = sec.ids
		for ly in range(15, -1, -1):
			var i: int = xz + ly * 16 * 16
			var id: int = ids[i]
			if not found_top and id != 0:
				top = wy_base + ly
				found_top = true
			var o: int = op[id]
			if o >= MAX_LEVEL:
				lvl = 0
			else:
				lvl = maxi(0, lvl - o)
			var old_s: int = sec.sky[i]
			if old_s != lvl:
				diffs.append([Vector3i(wx, wy_base + ly, wz), old_s, lvl])
				sec.sky[i] = lvl
				any = true
		if any:
			changed[sy] = true
	col.heightmap[xz] = top + 1
	return changed

static func sky_recolumn(_world, col, lx: int, lz: int, diffs: Array = []) -> Dictionary:
	var ptab := _partial_rules()
	var op_tabs: Array = []
	op_tabs.resize(Column._SECTION_COUNT)
	for sy in range(Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec != null:
			op_tabs[sy] = _pal_table_with(sec, 3, ptab)
	return _sky_recolumn_fast(col, lx, lz, diffs, op_tabs)

static func emission(state: McBlockState) -> int:
	var d := state.def()
	if d == null:
		return 0
	if state.get_prop(&"lit") == true and d.light_emission_lit >= 0:
		return d.light_emission_lit
	return d.light_emission

static func opacity(state: McBlockState) -> int:
	if state == null or state.is_air():
		return 0
	var d := state.def()
	return MAX_LEVEL if d == null else d.light_opacity

static func _edge_dist(p: Vector3i, c: Vector2i) -> int:
	var lo_x: int = c.x * WorldTopology._SECTION
	var lo_z: int = c.y * WorldTopology._SECTION
	var dx: int = maxi(0, maxi(lo_x - p.x, p.x - (lo_x + WorldTopology._SECTION - 1)))
	var dz: int = maxi(0, maxi(lo_z - p.z, p.z - (lo_z + WorldTopology._SECTION - 1)))
	return maxi(dx, dz)

static func _col_of(world, c: Vector2i) -> Variant:
	return world._column_at(c)

static func _op_fetch(world, opcaches: Dictionary, p: Vector3i) -> Array:
	if not WorldTopology.in_world(p.y):
		return []
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = _col_of(world, c)
	if col == null:
		return []
	var sy := WorldTopology.section_of(p.y)
	var key := Vector3i(c.x, c.y, sy)
	var sec = col.section_at(sy)
	if not opcaches.has(key):
		opcaches[key] = [pal_dirs(sec) if sec != null else [],
			sec.ids if sec != null else PackedByteArray()]
	return opcaches[key]

static func _op_index(p: Vector3i) -> int:
	return (p.x & 15) + 16 * ((p.z & 15) + 16 * ((p.y - WorldTopology._MIN_Y) & 15))

static func _op_of(world, opcaches: Dictionary, p: Vector3i, dir: int) -> int:
	var entry: Array = _op_fetch(world, opcaches, p)
	if entry.is_empty():
		return -1
	var tabs: Array = entry[0]
	if tabs.is_empty():
		return 0
	var tab: PackedByteArray = tabs[dir]
	var ids: PackedByteArray = entry[1]
	return tab[ids[_op_index(p)]]

static func _snap_of(sec, ptab: Dictionary) -> Dictionary:
	var em := PackedByteArray()
	var n: int = sec.pal.size()
	em.resize(n)
	for i in range(n):
		em[i] = emission(sec.pal[i])
	return {"ids": sec.ids.duplicate(), "op": _pal_dirs_with(sec, ptab), "em": em}

static func _snap_air(n: int) -> Dictionary:
	var zeros := PackedByteArray()
	zeros.resize(n)
	var em := PackedByteArray([0])
	var tabs: Array = []
	tabs.resize(6)
	var z := PackedByteArray([0])
	for d in range(6):
		tabs[d] = z
	return {"ids": zeros, "op": tabs, "em": em}

static func _snap_fill(col, ptab: Dictionary) -> void:
	var snaps: Dictionary = col.get_meta(_SNAP_KEY) if col.has_meta(_SNAP_KEY) else {}
	var added := false
	for sy in range(Column._SECTION_COUNT):
		if snaps.has(sy):
			continue
		var sec = col.section_at(sy)
		if sec == null:
			continue
		snaps[sy] = _snap_of(sec, ptab)
		added = true
	if added or not col.has_meta(_SNAP_KEY):
		col.set_meta(_SNAP_KEY, snaps)

static func _tabs_same(a: Array, b: Array) -> bool:
	if a.size() != b.size():
		return false
	for d in range(a.size()):
		if (a[d] as PackedByteArray) != (b[d] as PackedByteArray):
			return false
	return true

static func _op_cell_same(tabs_old: Array, tabs_new: Array, oi: int, ni: int) -> bool:
	for d in range(6):
		if (tabs_old[d] as PackedByteArray)[oi] != (tabs_new[d] as PackedByteArray)[ni]:
			return false
	return true

static func _op_max6(tabs: Array, i: int) -> int:
	var out: int = 0
	for d in range(6):
		out = maxi(out, int((tabs[d] as PackedByteArray)[i]))
	return out

class _BlockState extends RefCounted:
	var c: Vector2i = Vector2i.ZERO
	var center = null
	var changed: Dictionary = {}
	var buckets: Array = []
	var ncols: Array = []
	var sec_ids: Array = []
	var sec_ops: Array = []
	var c_secs: Array = []
	var m_bufs: Array = []
	var ptab: Dictionary = {}
	var simple_op: bool = true
	var phase: int = 0
	var seed_k: int = 0
	var lvl: int = 0
	var pops: int = 0

static func block_apply(world, c: Vector2i) -> Dictionary:
	var st := block_apply_new(world, c)
	while block_apply_step(world, st, false):
		pass
	return st.changed

static func block_apply_new(world, c: Vector2i) -> _BlockState:
	var st := _BlockState.new()
	st.c = c
	st.center = _col_of(world, c)
	if st.center == null:
		st.phase = 3
	return st

static func _block_setup(world, st: _BlockState) -> void:
	st.ptab = _partial_rules()
	st.simple_op = st.ptab.is_empty()
	st.buckets.resize(MAX_LEVEL + 1)
	for lvl in range(st.buckets.size()):
		st.buckets[lvl] = []
	st.ncols.resize(3 * 3)
	st.sec_ids.resize(_GRID_SLOTS)
	st.sec_ops.resize(_GRID_SLOTS)
	st.m_bufs.resize(_GRID_SLOTS)
	st.c_secs.resize(Column._SECTION_COUNT)
	var center = st.center
	for sy in range(Column._SECTION_COUNT):
		var sec = center.section_at(sy)
		if sec != null:
			sec.block_light.fill(0)
			st.c_secs[sy] = sec
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var nc: Vector2i = st.c + Vector2i(dx, dz)
			var ci: int = (dx + 1) * 3 + (dz + 1)
			var col: Variant = _col_of(world, nc) if world.is_loaded(nc) else null
			st.ncols[ci] = col
			if col == null:
				continue
			var slot0: int = ci * Column._SECTION_COUNT
			for sy in range(Column._SECTION_COUNT):
				var sec = col.section_at(sy)
				if sec != null:
					st.sec_ids[slot0 + sy] = sec.ids

static func _ensure_margin_zero(m_bufs: Array, slot: int) -> _LightBuf:
	var b: _LightBuf = m_bufs[slot]
	if b == null:
		b = _LightBuf.new()
		b.data.resize(WorldTopology._CELLS)
		m_bufs[slot] = b
	return b

static func block_apply_step(world, st: _BlockState, allow_yield: bool) -> bool:
	if st.phase >= 3:
		return false
	if st.center == null or _col_of(world, st.c) != st.center:
		st.phase = 3
		return false
	if st.phase == 0:
		_block_setup(world, st)
		st.phase = 1
	var ncols: Array = st.ncols
	var sec_ids: Array = st.sec_ids
	var sec_ops: Array = st.sec_ops
	var c_secs: Array = st.c_secs
	var m_bufs: Array = st.m_bufs
	var ptab: Dictionary = st.ptab
	var simple_op: bool = st.simple_op
	while st.phase == 1:
		var k: int = st.seed_k
		var col: Variant = ncols[k]
		if col != null:
			_snap_fill(col, ptab)
			var rdx: int = (k / 3) * 16
			var rdz: int = (k % 3) * 16
			var is_center := k == _CENTER_CI
			var slot0: int = k * Column._SECTION_COUNT
			for sy in range(Column._SECTION_COUNT):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				var pn: int = sec.pal.size()
				var ems := PackedByteArray()
				ems.resize(pn)
				var any := false
				for pi in range(1, pn):
					var e := emission(sec.pal[pi])
					if e > 0:
						ems[pi] = e
						any = true
				if not any:
					continue
				var ids: PackedByteArray = sec.ids
				var ry_base: int = sy * 16
				var csec = c_secs[sy] if is_center else null
				var mbuf: _LightBuf = null
				for i in range(ids.size()):
					var e2: int = ems[ids[i]]
					if e2 <= 0:
						continue
					var rx: int = rdx + (i & 15)
					var rz: int = rdz + ((i >> 4) & 15)
					var ed: int = maxi(maxi(0, maxi(16 - rx, rx - _C_HI)),
						maxi(0, maxi(16 - rz, rz - _C_HI)))
					if ed >= e2:
						continue
					var code: int = rx | (rz << _S_Z) | ((ry_base + (i >> 8)) << _S_Y)
					if is_center and csec != null:
						if csec.block_light[i] < e2:
							csec.block_light[i] = e2
							st.changed[sy] = true
							st.buckets[e2].append(code)
					else:
						if mbuf == null:
							mbuf = _ensure_margin_zero(m_bufs, slot0 + sy)
						if mbuf.data[i] < e2:
							mbuf.data[i] = e2
							st.buckets[e2].append(code)
		st.seed_k = k + 1
		if st.seed_k >= 3 * 3:
			st.phase = 2
			st.lvl = MAX_LEVEL
			break
		if allow_yield and _FrameScheduler.should_yield():
			return true
	var max_ry: int = WorldTopology._WORLD_H
	var n_secs: int = Column._SECTION_COUNT
	while st.lvl > 1:
		var bucket: Array = st.buckets[st.lvl]
		var cur_lvl: int = st.lvl
		while not bucket.is_empty():
			var code: int = bucket.pop_back()
			var rx: int = code & _M_XZ
			var rz: int = (code >> _S_Z) & _M_XZ
			var ry: int = code >> _S_Y
			var pci: int = (rx >> 4) * 3 + (rz >> 4)
			var psy: int = ry >> 4
			var pcell: int = (rx & 15) + 16 * ((rz & 15) + 16 * (ry & 15))
			if pci == _CENTER_CI and c_secs[psy] != null:
				if c_secs[psy].block_light[pcell] > cur_lvl:
					continue
			else:
				var pmb: _LightBuf = m_bufs[pci * n_secs + psy]
				if pmb != null and pmb.data[pcell] > cur_lvl:
					continue
			for di in range(6):
				var qx: int = rx + _DX6[di]
				var qy: int = ry + _DY6[di]
				var qz: int = rz + _DZ6[di]
				if qy < 0 or qy >= max_ry or qx < 0 or qx >= _SPAN_XZ or qz < 0 or qz >= _SPAN_XZ:
					continue
				var ci: int = (qx >> 4) * 3 + (qz >> 4)
				if ncols[ci] == null:
					continue
				var q_sy: int = qy >> 4
				var q_cell: int = (qx & 15) + 16 * ((qz & 15) + 16 * (qy & 15))
				var slot: int = ci * n_secs + q_sy
				var op: int = 0
				var ids_v: Variant = sec_ids[slot]
				if ids_v != null:
					var ops_v: Variant = sec_ops[slot]
					if ops_v == null:
						var osec = ncols[ci].section_at(q_sy)
						ops_v = pal_opacity(osec) if simple_op else _pal_dirs_with(osec, ptab)
						sec_ops[slot] = ops_v
					var qid: int = (ids_v as PackedByteArray)[q_cell]
					op = (ops_v as PackedByteArray)[qid] if simple_op else ((ops_v as Array)[di] as PackedByteArray)[qid]
					if op >= MAX_LEVEL:
						continue
				var next: int = cur_lvl - (1 if op <= 1 else op)
				if next <= 0:
					continue
				var ed2: int = maxi(maxi(0, maxi(16 - qx, qx - _C_HI)),
					maxi(0, maxi(16 - qz, qz - _C_HI)))
				if ed2 >= next:
					continue
				if ci == _CENTER_CI:
					var qsec = c_secs[q_sy]
					if qsec != null:
						if qsec.block_light[q_cell] >= next:
							continue
						qsec.block_light[q_cell] = next
						st.changed[q_sy] = true
						if next > 1:
							st.buckets[next].append(qx | (qz << _S_Z) | (qy << _S_Y))
						continue
				var qmb: _LightBuf = _ensure_margin_zero(m_bufs, slot)
				if qmb.data[q_cell] >= next:
					continue
				qmb.data[q_cell] = next
				if next > 1:
					st.buckets[next].append(qx | (qz << _S_Z) | (qy << _S_Y))
			st.pops += 1
			if st.pops % _YIELD_EVERY == 0 and allow_yield and _FrameScheduler.should_yield():
				return true
		st.lvl -= 1
		if allow_yield and _FrameScheduler.should_yield():
			return true
	st.phase = 3
	return false

static func _bl_get(world, cc: Dictionary, margin: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col: Variant = cc.get(c)
	if col == null:
		if not world.is_loaded(c):
			return -1
		col = _col_of(world, c)
		if col == null:
			return -1
		cc[c] = col
	var sec = col.section_at(WorldTopology.section_of(p.y))
	if sec == null:
		return int(margin.get(p, 0))
	return sec.block_light[_cell_i(p)]

static func _bl_set(world, c: Vector2i, p: Vector3i, lvl: int, cc: Dictionary,
		changed: Dictionary, margin: Dictionary) -> void:
	if not WorldTopology.in_world(p.y):
		return
	var pc := Vector2i(p.x >> 4, p.z >> 4)
	var col: Variant = cc.get(pc)
	if col == null:
		if not world.is_loaded(pc):
			return
		col = _col_of(world, pc)
		if col == null:
			return
		cc[pc] = col
	var sec = col.section_at(WorldTopology.section_of(p.y))
	if sec == null:
		margin[p] = lvl
		return
	sec.block_light[_cell_i(p)] = lvl
	if pc == c:
		changed[WorldTopology.section_of(p.y)] = true

static func _em_fetch(world, emcaches: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return 0
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = _col_of(world, c)
	if col == null:
		return 0
	var sy := WorldTopology.section_of(p.y)
	var key := Vector3i(c.x, c.y, sy)
	var sec = col.section_at(sy)
	if sec == null:
		return 0
	if not emcaches.has(key):
		var em := PackedByteArray()
		em.resize(sec.pal.size())
		for i in range(sec.pal.size()):
			em[i] = emission(sec.pal[i])
		emcaches[key] = [em, sec.ids]
	var entry: Array = emcaches[key]
	return (entry[0] as PackedByteArray)[(entry[1] as PackedByteArray)[_op_index(p)]]

static func _block_removal_batch(world, c: Vector2i, queue: Array, removed: Dictionary,
		cc: Dictionary, changed: Dictionary, margin: Dictionary, seeds: Dictionary) -> void:
	var head: int = 0
	while head < queue.size():
		var e: Array = queue[head]
		head += 1
		var p: Vector3i = e[0]
		var lvl: int = e[1]
		if lvl <= 1:
			continue
		for di in range(6):
			var q: Vector3i = p + _DIRS6[di]
			if removed.has(q):
				continue
			var lq := _bl_get(world, cc, margin, q)
			if lq < 0:
				continue
			if lq != 0 and lq < lvl:
				_bl_set(world, c, q, 0, cc, changed, margin)
				removed[q] = true
				queue.append([q, lq])
	var emcaches: Dictionary = {}
	for p_v: Vector3i in removed.keys():
		for di in range(6):
			var q: Vector3i = p_v + _DIRS6[di]
			var lq := _bl_get(world, cc, margin, q)
			if lq > 0:
				seeds[q] = maxi(int(seeds.get(q, 0)), lq)
		var em := _em_fetch(world, emcaches, p_v)
		if em > 0:
			seeds[p_v] = maxi(int(seeds.get(p_v, 0)), em)

static func _block_add(world, c: Vector2i, cc: Dictionary, seeds: Dictionary,
		changed: Dictionary, ptab_in: Variant = null) -> void:
	var buckets: Array = []
	buckets.resize(MAX_LEVEL + 1)
	for lvl in range(buckets.size()):
		buckets[lvl] = []
	var margin: Dictionary = {}
	var center = cc.get(c)
	if center == null:
		center = _col_of(world, c)
		if center != null:
			cc[c] = center
	var ptab: Dictionary = ptab_in if ptab_in is Dictionary else _partial_rules()
	var simple_op: bool = ptab.is_empty()
	var c_ops: Array = []
	var c_secs: Array = []
	c_ops.resize(Column._SECTION_COUNT)
	c_secs.resize(Column._SECTION_COUNT)
	var opcaches: Dictionary = {}
	for p_v: Vector3i in seeds.keys():
		var sl: int = int(seeds[p_v])
		if sl <= 0:
			continue
		var cur0 := _bl_get(world, cc, margin, p_v)
		if cur0 < 0 or cur0 > sl:
			continue
		if cur0 < sl:
			_bl_set(world, c, p_v, sl, cc, changed, margin)
		buckets[sl].append(p_v)
	var lo_x: int = c.x * 16
	var lo_z: int = c.y * 16
	var hi_x: int = lo_x + 16
	var hi_z: int = lo_z + 16
	var max_y: int = WorldTopology._MIN_Y + WorldTopology._WORLD_H
	for lvl in range(MAX_LEVEL, 1, -1):
		var bucket: Array = buckets[lvl]
		while not bucket.is_empty():
			var p: Vector3i = bucket.pop_back()
			var px: int = p.x
			var py: int = p.y
			var pz: int = p.z
			for di in range(6):
				var qx: int = px + _DX6[di]
				var qy: int = py + _DY6[di]
				var qz: int = pz + _DZ6[di]
				if qy < WorldTopology._MIN_Y or qy >= max_y:
					continue
				if qx >= lo_x and qx < hi_x and qz >= lo_z and qz < hi_z and center != null:
					var sy: int = (qy - WorldTopology._MIN_Y) >> 4
					var sec = c_secs[sy]
					if sec == null:
						sec = center.section_at(sy)
						c_secs[sy] = sec
					if sec != null:
						var ci: int = (qx & 15) + 16 * ((qz & 15) + 16 * ((qy - WorldTopology._MIN_Y) & 15))
						var ops = c_ops[sy]
						if ops == null:
							ops = pal_opacity(sec) if simple_op else _pal_dirs_with(sec, ptab)
							c_ops[sy] = ops
						var id: int = sec.ids[ci]
						var op: int = (ops as PackedByteArray)[id] if simple_op else ((ops as Array)[di] as PackedByteArray)[id]
						if op >= MAX_LEVEL:
							continue
						var next: int = lvl - (1 if op <= 1 else op)
						if next <= 0 or sec.block_light[ci] >= next:
							continue
						sec.block_light[ci] = next
						changed[sy] = true
						if next > 1:
							buckets[next].append(Vector3i(qx, qy, qz))
						continue
				var q := Vector3i(qx, qy, qz)
				var op2 := _op_of(world, opcaches, q, di)
				if op2 < 0 or op2 >= MAX_LEVEL:
					continue
				var next2 := lvl - (1 if op2 <= 1 else op2)
				if next2 <= 0 or _edge_dist(q, c) >= next2:
					continue
				if _bl_get(world, cc, margin, q) >= next2:
					continue
				_bl_set(world, c, q, next2, cc, changed, margin)
				if next2 > 1:
					buckets[next2].append(q)

static func block_update(world, c: Vector2i, pos: Vector3i, old_emission: int,
		new_emission: int, old_op: int, new_op: int) -> Dictionary:
	var changed: Dictionary = {}
	var cc: Dictionary = {}
	var margin: Dictionary = {}
	var cur := _bl_get(world, cc, margin, pos)
	if cur < 0:
		return changed
	var seeds: Dictionary = {}
	if (new_op > old_op or new_emission < old_emission) and cur > 0:
		_bl_set(world, c, pos, 0, cc, changed, margin)
		_block_removal_batch(world, c, [[pos, cur]], {pos: true}, cc, changed, margin, seeds)
	if new_emission > 0:
		seeds[pos] = maxi(int(seeds.get(pos, 0)), mini(new_emission, MAX_LEVEL))
	if new_op < old_op:
		for di in range(6):
			var q: Vector3i = pos + _DIRS6[di]
			var lq := _bl_get(world, cc, margin, q)
			if lq > 0:
				seeds[q] = maxi(int(seeds.get(q, 0)), lq)
	if not seeds.is_empty():
		_block_add(world, c, cc, seeds, changed)
	return changed

static func _block_relit(world, c: Vector2i, changed: Dictionary) -> bool:
	var center = _col_of(world, c)
	if center == null:
		return true
	if not center.has_meta(_SNAP_KEY):
		return false
	var snaps: Dictionary = center.get_meta(_SNAP_KEY)
	var ptab := _partial_rules()
	var cc: Dictionary = {c: center}
	var margin: Dictionary = {}
	var rem_q: Array = []
	var removed: Dictionary = {}
	var seeds: Dictionary = {}
	var opened: Array[Vector3i] = []
	var base_x: int = c.x * 16
	var base_z: int = c.y * 16
	for sy in range(Column._SECTION_COUNT):
		var sec = center.section_at(sy)
		if sec == null:
			if snaps.has(sy):
				snaps.erase(sy)
			continue
		if not snaps.has(sy):
			snaps[sy] = _snap_air(sec.ids.size())
		var snap: Dictionary = snaps[sy]
		var s_ids: PackedByteArray = snap["ids"]
		var em_old: PackedByteArray = snap["em"]
		var n: int = sec.pal.size()
		if s_ids == sec.ids and em_old.size() == n:
			continue
		var tabs_old: Array = snap["op"]
		var tabs_new: Array = _pal_dirs_with(sec, ptab)
		var em_new := PackedByteArray()
		em_new.resize(n)
		for i in range(n):
			em_new[i] = emission(sec.pal[i])
		if s_ids == sec.ids and em_old == em_new and _tabs_same(tabs_old, tabs_new):
			continue
		var wy_base: int = sy * 16 + WorldTopology._MIN_Y
		var a64: PackedInt64Array = s_ids.to_int64_array()
		var b64: PackedInt64Array = sec.ids.to_int64_array()
		for w in range(a64.size()):
			if a64[w] == b64[w]:
				continue
			var off := w * 8
			for k8 in range(8):
				var i := off + k8
				var oi: int = s_ids[i]
				var ni: int = sec.ids[i]
				if oi == ni:
					continue
				var oe: int = em_old[oi]
				var ne: int = em_new[ni]
				if oe == ne and _op_cell_same(tabs_old, tabs_new, oi, ni):
					continue
				var oo: int = _op_max6(tabs_old, oi)
				var no: int = _op_max6(tabs_new, ni)
				var p := Vector3i(base_x + (i & 15), wy_base + (i >> 8), base_z + ((i >> 4) & 15))
				var cur: int = sec.block_light[i]
				if (no > oo or ne < oe) and cur > 0:
					sec.block_light[i] = 0
					changed[sy] = true
					removed[p] = true
					rem_q.append([p, cur])
				if ne > 0:
					seeds[p] = maxi(int(seeds.get(p, 0)), mini(ne, MAX_LEVEL))
				if no < oo:
					opened.append(p)
		snaps[sy] = {"ids": sec.ids.duplicate(), "op": tabs_new, "em": em_new}
	if not rem_q.is_empty():
		_block_removal_batch(world, c, rem_q, removed, cc, changed, margin, seeds)
	if not opened.is_empty():
		for p: Vector3i in opened:
			for di in range(6):
				var q: Vector3i = p + _DIRS6[di]
				var lq := _bl_get(world, cc, margin, q)
				if lq > 0:
					seeds[q] = maxi(int(seeds.get(q, 0)), lq)
	if not seeds.is_empty():
		_block_add(world, c, cc, seeds, changed, ptab)
	return true

static func _cell_i(p: Vector3i) -> int:
	return (p.x & 15) + WorldTopology._SECTION * ((p.z & 15)
		+ WorldTopology._SECTION * WorldTopology.in_section(p.y))

static func _height_or_floor(col, hm: int) -> int:
	if hm == 0 and col.section_at(0) == null:
		return WorldTopology._MIN_Y
	return hm

static func sky_spread(world, c: Vector2i, cols: Array = []) -> Dictionary:
	var st := sky_spread_new(world, c, cols)
	while sky_spread_step(world, st, false):
		pass
	return st.changed

class _SkyState extends RefCounted:
	var c: Vector2i = Vector2i.ZERO
	var center = null
	var changed: Dictionary = {}
	var buckets: Array = []
	var ncols: Array = []
	var sec_ids: Array = []
	var sec_ref: Array = []
	var sec_ops: Array = []
	var m_bufs: Array = []
	var ptab: Dictionary = {}
	var simple_op: bool = true
	var hmp := PackedInt32Array()
	var hp: int = 0
	var phase: int = 0
	var seed_k: int = 0
	var lvl: int = 0
	var pops: int = 0
	var force_yield: bool = false
	var allow_yield: bool = false
	var cols: Array = []
	var seeded: Dictionary = {}

static func sky_spread_new(world, c: Vector2i, cols: Array = []) -> _SkyState:
	var st := _SkyState.new()
	st.c = c
	st.cols = cols
	st.center = _col_of(world, c)
	if st.center == null:
		st.phase = 3
	return st

static func _sky_yield(st: _SkyState) -> bool:
	return st.force_yield or (st.allow_yield and _FrameScheduler.should_yield())

static func _sky_spread_setup(world, st: _SkyState) -> void:
	st.ptab = _partial_rules()
	st.simple_op = st.ptab.is_empty()
	st.buckets.resize(MAX_LEVEL + 1)
	for lvl in range(st.buckets.size()):
		st.buckets[lvl] = []
	st.ncols.resize(3 * 3)
	st.sec_ids.resize(_GRID_SLOTS)
	st.sec_ref.resize(_GRID_SLOTS)
	st.sec_ops.resize(_GRID_SLOTS)
	st.m_bufs.resize(_GRID_SLOTS)
	var full_seed: bool = st.cols.is_empty()
	if full_seed:
		st.hp = WorldTopology._SECTION * 3 + 2
		st.hmp.resize(st.hp * st.hp)
		st.hmp.fill(-2147483648)
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var nc0: Vector2i = st.c + Vector2i(dx, dz)
			var ci: int = (dx + 1) * 3 + (dz + 1)
			var col0: Variant = _col_of(world, nc0) if world.is_loaded(nc0) else null
			st.ncols[ci] = col0
			if col0 == null:
				continue
			var slot0: int = ci * Column._SECTION_COUNT
			for sy in range(Column._SECTION_COUNT):
				var sec = col0.section_at(sy)
				if sec != null:
					st.sec_ids[slot0 + sy] = sec.ids
					st.sec_ref[slot0 + sy] = sec
			if full_seed:
				var hm0: PackedInt32Array = col0.heightmap
				var sec0_null: bool = col0.section_at(0) == null
				var ox_h: int = 1 + (dx + 1) * 16
				var oz_h: int = 1 + (dz + 1) * 16
				for lz0 in range(16):
					var h_dst: int = ox_h + st.hp * (oz_h + lz0)
					var h_src: int = 16 * lz0
					for lx0 in range(16):
						var hv: int = hm0[h_src + lx0]
						st.hmp[h_dst + lx0] = WorldTopology._MIN_Y if (hv == 0 and sec0_null) else hv

static func _ensure_sky_margin(st: _SkyState, ci: int, sy: int, slot: int) -> _LightBuf:
	var b: _LightBuf = st.m_bufs[slot]
	if b != null:
		return b
	b = _LightBuf.new()
	var sec = st.sec_ref[slot]
	if sec != null:
		b.data = (sec.sky as PackedByteArray).duplicate()
	else:
		b.data.resize(WorldTopology._CELLS)
		var col = st.ncols[ci]
		var hm_arr: PackedInt32Array = col.heightmap
		var sec0_null: bool = col.section_at(0) == null
		var wy_base: int = sy * 16 + WorldTopology._MIN_Y
		for lz in range(16):
			var z_row: int = 16 * lz
			for lx in range(16):
				var xz: int = lx + z_row
				var hv: int = hm_arr[xz]
				var hm: int = WorldTopology._MIN_Y if (hv == 0 and sec0_null) else hv
				var ly0: int = maxi(0, hm - wy_base)
				for ly in range(ly0, 16):
					b.data[xz + ly * 16 * 16] = MAX_LEVEL
	st.m_bufs[slot] = b
	return b

static func _sky_read_fast(st: _SkyState, ci: int, sy: int, slot: int, qx: int, ry: int, qz: int, cell_i: int) -> int:
	var mb: _LightBuf = st.m_bufs[slot]
	if mb != null:
		return mb.data[cell_i]
	var sec = st.sec_ref[slot]
	if sec != null:
		return sec.sky[cell_i]
	var col = st.ncols[ci]
	var hv: int = col.heightmap[(qx & 15) + 16 * (qz & 15)]
	var hm: int = WorldTopology._MIN_Y if (hv == 0 and col.section_at(0) == null) else hv
	return MAX_LEVEL if (ry + WorldTopology._MIN_Y) >= hm else 0

static func sky_spread_step(world, st: _SkyState, allow_yield: bool) -> bool:
	if st.phase >= 3:
		return false
	if st.center == null or _col_of(world, st.c) != st.center:
		st.phase = 3
		return false
	st.allow_yield = allow_yield
	if st.phase == 0:
		_sky_spread_setup(world, st)
		st.phase = 1
	while st.phase == 1:
		if not st.cols.is_empty():
			_seed_cols_fast(st)
			st.phase = 2
			st.lvl = MAX_LEVEL
			break
		var k: int = st.seed_k
		var dx: int = k / 3 - 1
		var dz: int = k % 3 - 1
		var col: Variant = st.ncols[k]
		if col != null:
			_sky_spread_seed_col(st, col, dx, dz, k)
		st.seed_k = k + 1
		if st.seed_k >= 3 * 3:
			st.phase = 2
			st.lvl = MAX_LEVEL
			break
		if _sky_yield(st):
			return true
	var ncols: Array = st.ncols
	var sec_ids: Array = st.sec_ids
	var sec_ref: Array = st.sec_ref
	var sec_ops: Array = st.sec_ops
	var m_bufs: Array = st.m_bufs
	var ptab: Dictionary = st.ptab
	var simple_op: bool = st.simple_op
	var max_ry: int = WorldTopology._WORLD_H
	var n_secs: int = Column._SECTION_COUNT
	var c_slot0: int = _CENTER_CI * n_secs
	while st.lvl > 1:
		var bucket: Array = st.buckets[st.lvl]
		var cur_lvl: int = st.lvl
		while not bucket.is_empty():
			var code: int = bucket.pop_back()
			var rx: int = code & _M_XZ
			var rz: int = (code >> _S_Z) & _M_XZ
			var ry: int = code >> _S_Y
			if cur_lvl < MAX_LEVEL:
				var pci: int = (rx >> 4) * 3 + (rz >> 4)
				var psy: int = ry >> 4
				var pslot: int = pci * n_secs + psy
				var pcell: int = (rx & 15) + 16 * ((rz & 15) + 16 * (ry & 15))
				if _sky_read_fast(st, pci, psy, pslot, rx, ry, rz, pcell) > cur_lvl:
					continue
			for di in range(6):
				var qx: int = rx + _DX6[di]
				var qy: int = ry + _DY6[di]
				var qz: int = rz + _DZ6[di]
				if qy < 0 or qy >= max_ry or qx < 0 or qx >= _SPAN_XZ or qz < 0 or qz >= _SPAN_XZ:
					continue
				var ci: int = (qx >> 4) * 3 + (qz >> 4)
				if ncols[ci] == null:
					continue
				var q_sy: int = qy >> 4
				var q_cell: int = (qx & 15) + 16 * ((qz & 15) + 16 * (qy & 15))
				var slot: int = ci * n_secs + q_sy
				var op: int = 0
				var ids_v: Variant = sec_ids[slot]
				if ids_v != null:
					var ops_v: Variant = sec_ops[slot]
					if ops_v == null:
						var osec = sec_ref[slot]
						ops_v = pal_opacity(osec) if simple_op else _pal_dirs_with(osec, ptab)
						sec_ops[slot] = ops_v
					var qid: int = (ids_v as PackedByteArray)[q_cell]
					op = (ops_v as PackedByteArray)[qid] if simple_op else ((ops_v as Array)[di] as PackedByteArray)[qid]
					if op >= MAX_LEVEL:
						continue
				var next: int = cur_lvl - (1 if op <= 1 else op)
				if next <= 0:
					continue
				var ed: int = maxi(maxi(0, maxi(16 - qx, qx - _C_HI)),
					maxi(0, maxi(16 - qz, qz - _C_HI)))
				if ed >= next:
					continue
				if ci == _CENTER_CI:
					var qsec = sec_ref[c_slot0 + q_sy]
					if qsec != null:
						if qsec.sky[q_cell] >= next:
							continue
						qsec.sky[q_cell] = next
						st.changed[q_sy] = true
						if next > 1:
							st.buckets[next].append(qx | (qz << _S_Z) | (qy << _S_Y))
						continue
				if _sky_read_fast(st, ci, q_sy, slot, qx, qy, qz, q_cell) >= next:
					continue
				var qmb: _LightBuf = _ensure_sky_margin(st, ci, q_sy, slot)
				qmb.data[q_cell] = next
				if next > 1:
					st.buckets[next].append(qx | (qz << _S_Z) | (qy << _S_Y))
			st.pops += 1
			if st.pops % _YIELD_EVERY == 0 and _sky_yield(st):
				return true
		st.lvl -= 1
		if _sky_yield(st):
			return true
	st.phase = 3
	return false

static func _sky_spread_seed_col(st: _SkyState, col, dx: int, dz: int, col_ci: int) -> void:
	var rdx: int = (dx + 1) * 16
	var rdz: int = (dz + 1) * 16
	var hm_arr: PackedInt32Array = col.heightmap
	var sec0_null: bool = col.section_at(0) == null
	var hmp: PackedInt32Array = st.hmp
	var hp: int = st.hp
	var n_secs: int = Column._SECTION_COUNT
	var slot0: int = col_ci * n_secs
	var sec_ref: Array = st.sec_ref
	var sec_ids: Array = st.sec_ids
	var sec_ops: Array = st.sec_ops
	var ncols: Array = st.ncols
	var ptab: Dictionary = st.ptab
	var simple_op: bool = st.simple_op
	var b15: Array = st.buckets[MAX_LEVEL]
	for lz in range(16):
		var rz: int = rdz + lz
		var ed_z: int = maxi(0, maxi(16 - rz, rz - _C_HI))
		if ed_z >= MAX_LEVEL:
			continue
		var pz: int = rdz + lz + 1
		var h_row: int = 16 * lz
		var hp_row: int = hp * pz
		for lx in range(16):
			var rx: int = rdx + lx
			var ed_x: int = maxi(0, maxi(16 - rx, rx - _C_HI))
			if maxi(ed_x, ed_z) >= MAX_LEVEL:
				continue
			var hv: int = hm_arr[lx + h_row]
			var h: int = WorldTopology._MIN_Y if (hv == 0 and sec0_null) else hv
			var px: int = rdx + lx + 1
			var hi: int = maxi(maxi(h, hmp[px + hp_row]), maxi(hmp[px + 1 + hp_row],
					maxi(hmp[px - 1 + hp_row], maxi(hmp[px + hp_row + hp], hmp[px + hp_row - hp]))))
			if h >= hi:
				continue
			for wy in range(h, hi):
				var ry: int = wy - WorldTopology._MIN_Y
				var sy: int = ry >> 4
				var ssec = sec_ref[slot0 + sy]
				if ssec == null:
					continue
				var ly: int = ry & 15
				var ic: int = lx + 16 * (lz + 16 * ly)
				if ssec.sky[ic] < MAX_LEVEL:
					continue
				var useful := false
				for di: int in _HORIZ_DI:
					var qx: int = rx + _DX6[di]
					var qz: int = rz + _DZ6[di]
					if qx < 0 or qx >= _SPAN_XZ or qz < 0 or qz >= _SPAN_XZ:
						continue
					var nci: int = (qx >> 4) * 3 + (qz >> 4)
					if ncols[nci] == null:
						continue
					var nslot: int = nci * n_secs + sy
					var nsec = sec_ref[nslot]
					if nsec == null:
						continue
					var q_cell: int = (qx & 15) + 16 * ((qz & 15) + 16 * ly)
					var op: int = 0
					var nids_v: Variant = sec_ids[nslot]
					if nids_v != null:
						var nops_v: Variant = sec_ops[nslot]
						if nops_v == null:
							nops_v = pal_opacity(nsec) if simple_op else _pal_dirs_with(nsec, ptab)
							sec_ops[nslot] = nops_v
						var nid: int = (nids_v as PackedByteArray)[q_cell]
						op = (nops_v as PackedByteArray)[nid] if simple_op else ((nops_v as Array)[di] as PackedByteArray)[nid]
						if op >= MAX_LEVEL:
							continue
					var next: int = MAX_LEVEL - (1 if op <= 1 else op)
					if nsec.sky[q_cell] >= next:
						continue
					var ed2: int = maxi(maxi(0, maxi(16 - qx, qx - _C_HI)),
						maxi(0, maxi(16 - qz, qz - _C_HI)))
					if ed2 >= next:
						continue
					useful = true
					break
				if useful:
					b15.append(rx | (rz << _S_Z) | (ry << _S_Y))

static func _seed_cols_fast(st: _SkyState) -> void:
	var center = st.center
	var hm_arr: PackedInt32Array = center.heightmap
	var sec0_null: bool = center.section_at(0) == null
	var ncols: Array = st.ncols
	var sec_ids: Array = st.sec_ids
	var sec_ref: Array = st.sec_ref
	var sec_ops: Array = st.sec_ops
	var ptab: Dictionary = st.ptab
	var simple_op: bool = st.simple_op
	var n_secs: int = Column._SECTION_COUNT
	var c_slot0: int = _CENTER_CI * n_secs
	var solid_sec := PackedByteArray()
	solid_sec.resize(n_secs)
	if simple_op:
		for sy0 in range(n_secs):
			var s0 = sec_ref[c_slot0 + sy0]
			if s0 == null:
				continue
			var ids0: PackedByteArray = sec_ids[c_slot0 + sy0]
			if ids0.find(0) >= 0:
				continue
			var op0: Variant = sec_ops[c_slot0 + sy0]
			if op0 == null:
				op0 = pal_opacity(s0)
				sec_ops[c_slot0 + sy0] = op0
			var opb: PackedByteArray = op0
			var all_blk := true
			for pi in range(1, opb.size()):
				if opb[pi] < MAX_LEVEL:
					all_blk = false
					break
			if all_blk:
				solid_sec[sy0] = 1
	for colp: Vector2i in st.cols:
		var lx: int = colp.x
		var lz: int = colp.y
		var rx: int = 16 + lx
		var rz: int = 16 + lz
		var xz: int = lx + 16 * lz
		var hv: int = hm_arr[xz]
		var hm: int = WorldTopology._MIN_Y if (hv == 0 and sec0_null) else hv
		for sy in range(n_secs - 1, -1, -1):
			if solid_sec[sy] == 1:
				continue
			var wy_lo: int = sy * 16 + WorldTopology._MIN_Y
			var cslot: int = c_slot0 + sy
			var psec = sec_ref[cslot]
			if psec == null and wy_lo >= hm:
				continue
			for ly in range(15, -1, -1):
				var wy: int = wy_lo + ly
				var ry: int = sy * 16 + ly
				var cell_i: int = xz + ly * 16 * 16
				var p_sky: int = psec.sky[cell_i] if psec != null else (MAX_LEVEL if wy >= hm else 0)
				if p_sky == MAX_LEVEL:
					if psec != null:
						for di: int in _HORIZ_DI:
							var qx: int = rx + _DX6[di]
							var qz: int = rz + _DZ6[di]
							var nci: int = (qx >> 4) * 3 + (qz >> 4)
							if ncols[nci] == null:
								continue
							var nslot: int = nci * n_secs + sy
							var q_cell: int = (qx & 15) + 16 * ((qz & 15) + 16 * ly)
							var nsky: int = _sky_read_fast(st, nci, sy, nslot, qx, ry, qz, q_cell)
							if nsky < MAX_LEVEL - 1:
								var pcode: int = rx | (rz << _S_Z) | (ry << _S_Y)
								if not st.seeded.has(pcode):
									st.seeded[pcode] = true
									st.buckets[MAX_LEVEL].append(pcode)
								break
					continue
				if p_sky >= MAX_LEVEL - 1:
					continue
				if psec != null:
					var ids_v: Variant = sec_ids[cslot]
					var ops_v: Variant = sec_ops[cslot]
					if ops_v == null:
						ops_v = pal_opacity(psec) if simple_op else _pal_dirs_with(psec, ptab)
						sec_ops[cslot] = ops_v
					var pid: int = (ids_v as PackedByteArray)[cell_i]
					if simple_op:
						if (ops_v as PackedByteArray)[pid] >= MAX_LEVEL:
							continue
					else:
						var all_op := true
						for di6 in range(6):
							if ((ops_v as Array)[di6] as PackedByteArray)[pid] < MAX_LEVEL:
								all_op = false
								break
						if all_op:
							continue
				for di: int in _HORIZ_DI:
					var qx: int = rx + _DX6[di]
					var qz: int = rz + _DZ6[di]
					var nci: int = (qx >> 4) * 3 + (qz >> 4)
					if ncols[nci] == null:
						continue
					var nslot: int = nci * n_secs + sy
					var q_cell: int = (qx & 15) + 16 * ((qz & 15) + 16 * ly)
					var lvl: int = _sky_read_fast(st, nci, sy, nslot, qx, ry, qz, q_cell)
					if lvl < 2 or lvl - 1 <= p_sky:
						continue
					var ed: int = maxi(maxi(0, maxi(16 - qx, qx - _C_HI)),
						maxi(0, maxi(16 - qz, qz - _C_HI)))
					if ed >= lvl:
						continue
					var qcode: int = qx | (qz << _S_Z) | (ry << _S_Y)
					if st.seeded.has(qcode):
						continue
					st.seeded[qcode] = true
					st.buckets[lvl].append(qcode)

static func _sky_live(world, cc: Dictionary, margin: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col: Variant = cc.get(c)
	if col == null:
		if not world.is_loaded(c):
			return -1
		col = _col_of(world, c)
		if col == null:
			return -1
		cc[c] = col
	var sec = col.section_at(WorldTopology.section_of(p.y))
	if sec == null:
		if margin.has(p):
			return int(margin[p])
		var hm := _height_or_floor(col, col.heightmap[(p.x & 15) + WorldTopology._SECTION * (p.z & 15)])
		return MAX_LEVEL if p.y >= hm else 0
	return sec.sky[_cell_i(p)]

static func _sky_set(world, c: Vector2i, p: Vector3i, lvl: int, cc: Dictionary,
		changed: Dictionary, margin: Dictionary) -> void:
	if not WorldTopology.in_world(p.y):
		return
	var pc := Vector2i(p.x >> 4, p.z >> 4)
	var col: Variant = cc.get(pc)
	if col == null:
		if not world.is_loaded(pc):
			return
		col = _col_of(world, pc)
		if col == null:
			return
		cc[pc] = col
	var sec = col.section_at(WorldTopology.section_of(p.y))
	if sec == null:
		margin[p] = lvl
		return
	sec.sky[_cell_i(p)] = lvl
	if pc == c:
		changed[WorldTopology.section_of(p.y)] = true

static func _sky_reclaim(world, c: Vector2i, removals: Dictionary, changed: Dictionary) -> void:
	var cc: Dictionary = {}
	var margin: Dictionary = {}
	var seeds: Dictionary = {}
	var queue: Array = []
	var removed: Dictionary = {}
	for p_v: Vector3i in removals.keys():
		removed[p_v] = true
		queue.append([p_v, int(removals[p_v])])
	var head: int = 0
	while head < queue.size():
		var e: Array = queue[head]
		head += 1
		var p: Vector3i = e[0]
		var lvl: int = e[1]
		for di in range(6):
			var q: Vector3i = p + _DIRS6[di]
			if removed.has(q):
				continue
			var lq := _sky_live(world, cc, margin, q)
			if lq < 0:
				continue
			if lq != 0 and lq < lvl:
				_sky_set(world, c, q, 0, cc, changed, margin)
				removed[q] = true
				queue.append([q, lq])
	for p_v: Vector3i in removed.keys():
		for di in range(6):
			var q: Vector3i = p_v + _DIRS6[di]
			var lq := _sky_live(world, cc, margin, q)
			if lq > 0:
				seeds[q] = lq
	var buckets: Array = []
	buckets.resize(MAX_LEVEL + 1)
	for lvl in range(buckets.size()):
		buckets[lvl] = []
	for p_v: Vector3i in seeds.keys():
		buckets[seeds[p_v]].append(p_v)
	var expanded: Dictionary = {}
	var opcaches: Dictionary = {}
	for lvl in range(MAX_LEVEL, 0, -1):
		var bucket: Array = buckets[lvl]
		while not bucket.is_empty():
			var p: Vector3i = bucket.pop_back()
			if expanded.has(p):
				continue
			expanded[p] = true
			var cur := _sky_live(world, cc, margin, p)
			if cur < 0 or cur > lvl:
				continue
			_sky_set(world, c, p, lvl, cc, changed, margin)
			if lvl <= 1:
				continue
			for di in range(6):
				var q: Vector3i = p + _DIRS6[di]
				var op := _op_of(world, opcaches, q, di)
				if op < 0 or op >= MAX_LEVEL:
					continue
				var next := lvl - maxi(1, op)
				if next <= 0:
					continue
				if _edge_dist(q, c) >= next + WorldTopology._SECTION:
					continue
				if _sky_live(world, cc, margin, q) >= next:
					continue
				buckets[next].append(q)

static func relight(world, c: Vector2i, cols: Array, need_block: bool = true) -> Dictionary:
	var changed: Dictionary = {}
	var col = _col_of(world, c)
	if col == null:
		return changed
	var diffs: Array = []
	if not cols.is_empty():
		var ptab := _partial_rules()
		var op_tabs: Array = []
		op_tabs.resize(Column._SECTION_COUNT)
		var zero_sky := PackedByteArray()
		zero_sky.resize(Column._SECTION_COUNT)
		for sy in range(Column._SECTION_COUNT):
			var sec = col.section_at(sy)
			if sec != null:
				op_tabs[sy] = _pal_table_with(sec, 3, ptab)
				if _sec_sky_all_zero(sec):
					zero_sky[sy] = 1
		for p: Vector2i in cols:
			var ch := _sky_recolumn_fast(col, p.x, p.y, diffs, op_tabs, zero_sky)
			for k: int in ch.keys():
				changed[k] = true
	var removals: Dictionary = {}
	for d_v: Array in diffs:
		if int(d_v[2]) < int(d_v[1]):
			removals[d_v[0]] = int(d_v[1])
	if need_block:
		if not _block_relit(world, c, changed):
			var bch := block_apply(world, c)
			for k: int in bch.keys():
				changed[k] = true
	if not removals.is_empty():
		_sky_reclaim(world, c, removals, changed)
	if not cols.is_empty():
		var sch := sky_spread(world, c, cols)
		for k: int in sch.keys():
			changed[k] = true
	return changed
