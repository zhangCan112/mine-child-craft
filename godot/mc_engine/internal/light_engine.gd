extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Rules := preload("res://mc_engine/internal/rule_defaults.gd")

const MAX_LEVEL := 15
const _DIRS6 := [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
	Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
const _SNAP_KEY := &"_light_snap_block"

static func pal_opacity(sec) -> PackedByteArray:
	var out := PackedByteArray()
	var n: int = sec.pal.size()
	out.resize(n)
	for i in range(n):
		if i == 0:
			out[i] = 0
			continue
		var st: McBlockState = sec.pal[i]
		out[i] = Mc.blocks.get_def(st.def_id).light_opacity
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
	for i in range(n):
		if i == 0:
			out[i] = 0
			continue
		out[i] = _state_op(sec.pal[i], dir, tab)
	return out

static func pal_dirs(sec) -> Array:
	var tab := _partial_rules()
	var out: Array = []
	out.resize(6)
	for d in range(6):
		out[d] = pal_opacity(sec) if tab.is_empty() else _pal_dir_table(sec, d, tab)
	return out

static func _pal_table(sec, dir: int) -> PackedByteArray:
	var tab := _partial_rules()
	if tab.is_empty():
		return pal_opacity(sec)
	return _pal_dir_table(sec, dir, tab)

class _SkyApplyState extends RefCounted:
	var col = null
	var lvls := PackedInt32Array()
	var sy: int = 0
	var done: bool = false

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
	return st

static func sky_apply_step(st: _SkyApplyState, allow_yield: bool) -> bool:
	if st.done:
		return false
	while st.sy >= 0:
		var sec = st.col.section_at(st.sy)
		if sec != null:
			var op := _pal_table(sec, 3)
			for x in range(WorldTopology._SECTION):
				for z in range(WorldTopology._SECTION):
					var ci: int = x + WorldTopology._SECTION * z
					var lvl: int = st.lvls[ci]
					for ly in range(WorldTopology._SECTION - 1, -1, -1):
						var o: int = op[sec.ids[x + WorldTopology._SECTION * (z + WorldTopology._SECTION * ly)]]
						if o >= MAX_LEVEL:
							lvl = 0
						else:
							lvl = maxi(0, lvl - o)
						sec.sky[x + WorldTopology._SECTION * (z + WorldTopology._SECTION * ly)] = lvl
					st.lvls[ci] = lvl
		st.sy -= 1
		if allow_yield and _FrameScheduler.should_yield():
			return true
	st.done = true
	return false

static func sky_recolumn(world, col, lx: int, lz: int, diffs: Array = []) -> Dictionary:
	var changed: Dictionary = {}
	var lvl := MAX_LEVEL
	for sy in range(Column._SECTION_COUNT - 1, -1, -1):
		var sec = col.section_at(sy)
		var vals := PackedByteArray()
		vals.resize(WorldTopology._SECTION)
		var op := _pal_table(sec, 3) if sec != null else PackedByteArray()
		for ly in range(WorldTopology._SECTION - 1, -1, -1):
			if sec != null:
				var o: int = op[sec.ids[lx + WorldTopology._SECTION * (lz + WorldTopology._SECTION * ly)]]
				if o >= MAX_LEVEL:
					lvl = 0
				else:
					lvl = maxi(0, lvl - o)
			vals[ly] = lvl
		if sec == null:
			continue
		var any := false
		for ly in range(WorldTopology._SECTION):
			var i: int = lx + WorldTopology._SECTION * (lz + WorldTopology._SECTION * ly)
			if sec.sky[i] != vals[ly]:
				diffs.append([Vector3i(col.cx * WorldTopology._SECTION + lx,
					WorldTopology._MIN_Y + sy * WorldTopology._SECTION + ly,
					col.cz * WorldTopology._SECTION + lz), int(sec.sky[i]), int(vals[ly])])
				sec.sky[i] = vals[ly]
				any = true
		if any:
			changed[sy] = true
	var top: int = -1
	for sy in range(Column._SECTION_COUNT - 1, -1, -1):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var hit := false
		for ly in range(WorldTopology._SECTION - 1, -1, -1):
			var i: int = lx + WorldTopology._SECTION * (lz + WorldTopology._SECTION * ly)
			if sec.ids[i] != 0:
				top = sy * WorldTopology._SECTION + ly + WorldTopology._MIN_Y
				hit = true
				break
		if hit:
			break
	col.heightmap[lx + WorldTopology._SECTION * lz] = top + 1
	return changed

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
	var in_c := WorldTopology.in_chunk(p)
	return in_c.x + WorldTopology._SECTION * (in_c.z
		+ WorldTopology._SECTION * WorldTopology.in_section(p.y))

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

static func _opaque_all(world, opcaches: Dictionary, p: Vector3i) -> bool:
	var entry: Array = _op_fetch(world, opcaches, p)
	if entry.is_empty():
		return false
	var tabs: Array = entry[0]
	if tabs.is_empty():
		return false
	var ids: PackedByteArray = entry[1]
	var i: int = _op_index(p)
	for d in range(6):
		var tab: PackedByteArray = tabs[d]
		if tab[ids[i]] < MAX_LEVEL:
			return false
	return true

static func _snap_of(sec) -> Dictionary:
	var em := PackedByteArray()
	var n: int = sec.pal.size()
	em.resize(n)
	for i in range(n):
		em[i] = emission(sec.pal[i])
	return {"ids": sec.ids.duplicate(), "op": pal_dirs(sec), "em": em}

static func _snap_air(n: int) -> Dictionary:
	var zeros := PackedByteArray()
	zeros.resize(n)
	var em := PackedByteArray([0])
	var tabs: Array = []
	tabs.resize(6)
	for d in range(6):
		tabs[d] = PackedByteArray([0])
	return {"ids": zeros, "op": tabs, "em": em}

static func _snap_fill(col) -> void:
	var snaps: Dictionary = col.get_meta(_SNAP_KEY) if col.has_meta(_SNAP_KEY) else {}
	for sy in range(Column._SECTION_COUNT):
		if snaps.has(sy):
			continue
		var sec = col.section_at(sy)
		if sec == null:
			continue
		snaps[sy] = _snap_of(sec)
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

static func block_apply(world, c: Vector2i) -> Dictionary:
	var center = _col_of(world, c)
	if center == null:
		return {}
	var changed: Dictionary = {}
	for sy in range(Column._SECTION_COUNT):
		var sec = center.section_at(sy)
		if sec != null:
			sec.block_light.fill(0)
	var buckets: Array = []
	buckets.resize(MAX_LEVEL + 1)
	for lvl in range(buckets.size()):
		buckets[lvl] = []
	var opcaches: Dictionary = {}
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var nc := c + Vector2i(dx, dz)
			if not world.is_loaded(nc):
				continue
			var col = _col_of(world, nc)
			_snap_fill(col)
			var base := Vector3i(nc.x * WorldTopology._SECTION,
				0, nc.y * WorldTopology._SECTION)
			for sy in range(Column._SECTION_COUNT):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				var ems := PackedByteArray()
				ems.resize(sec.pal.size())
				var any := false
				for pi in range(sec.pal.size()):
					var e := emission(sec.pal[pi])
					ems[pi] = e if e > 0 else 0
					if e > 0:
						any = true
				if not any:
					continue
				for i in range(sec.ids.size()):
					var e2: int = ems[sec.ids[i]]
					if e2 <= 0:
						continue
					var p := Vector3i(base.x + (i & 15), sy * WorldTopology._SECTION
						+ WorldTopology._MIN_Y + (i >> 8), base.z + ((i >> 4) & 15))
					if _edge_dist(p, c) >= e2:
						continue
					buckets[e2].append(p)
	var margin: Dictionary = {}
	for lvl in range(MAX_LEVEL, 0, -1):
		var bucket: Array = buckets[lvl]
		while not bucket.is_empty():
			var p: Vector3i = bucket.pop_back()
			var in_center := (p.x >> 4) == c.x and (p.z >> 4) == c.y
			if in_center:
				var sec0 = center.section_at(WorldTopology.section_of(p.y))
				if sec0 != null:
					var ic: int = _cell_i(p)
					if sec0.block_light[ic] >= lvl:
						continue
					sec0.block_light[ic] = lvl
					changed[WorldTopology.section_of(p.y)] = true
				else:
					if int(margin.get(p, -1)) >= lvl:
						continue
					margin[p] = lvl
			else:
				if int(margin.get(p, -1)) >= lvl:
					continue
				margin[p] = lvl
			if lvl <= 1:
				continue
			for di in range(6):
				var d: Vector3i = _DIRS6[di]
				var q: Vector3i = p + d
				var op := _op_of(world, opcaches, q, di)
				if op < 0 or op >= MAX_LEVEL:
					continue
				var next := lvl - maxi(1, op)
				if next <= 0:
					continue
				if _edge_dist(q, c) >= next:
					continue
				if (q.x >> 4) == c.x and (q.z >> 4) == c.y:
					var secq = center.section_at(WorldTopology.section_of(q.y))
					if secq != null:
						if secq.block_light[_cell_i(q)] >= next:
							continue
					elif int(margin.get(q, -1)) >= next:
						continue
				elif int(margin.get(q, -1)) >= next:
					continue
				if next >= 1:
					buckets[next].append(q)
	return changed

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

static func _block_removal(world, c: Vector2i, pos: Vector3i, cur: int, cc: Dictionary,
		changed: Dictionary, margin: Dictionary, seeds: Dictionary) -> void:
	_bl_set(world, c, pos, 0, cc, changed, margin)
	var queue: Array = [[pos, cur]]
	var removed: Dictionary = {pos: true}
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
				seeds[q] = lq
		var em := _em_fetch(world, emcaches, p_v)
		if em > 0:
			seeds[p_v] = em

static func _block_add(world, c: Vector2i, cc: Dictionary, seeds: Dictionary,
		changed: Dictionary) -> void:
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
	var opcaches: Dictionary = {}
	var c_ops: Array = []
	var c_secs: Array = []
	c_ops.resize(Column._SECTION_COUNT)
	c_secs.resize(Column._SECTION_COUNT)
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
	var lo_x: int = c.x * WorldTopology._SECTION
	var lo_z: int = c.y * WorldTopology._SECTION
	var hi_x: int = lo_x + WorldTopology._SECTION
	var hi_z: int = lo_z + WorldTopology._SECTION
	for lvl in range(MAX_LEVEL, 1, -1):
		var bucket: Array = buckets[lvl]
		while not bucket.is_empty():
			var p: Vector3i = bucket.pop_back()
			for di in range(6):
				var d: Vector3i = _DIRS6[di]
				var qx: int = p.x + d.x
				var qy: int = p.y + d.y
				var qz: int = p.z + d.z
				if not WorldTopology.in_world(qy):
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
							ops = pal_dirs(sec)
							c_ops[sy] = ops
						var op: int = (ops[di] as PackedByteArray)[sec.ids[ci]]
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
				var next2 := lvl - maxi(1, op2)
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
		_block_removal(world, c, pos, cur, cc, changed, margin, seeds)
	if new_emission > 0:
		seeds[pos] = mini(new_emission, MAX_LEVEL)
	if new_op < old_op:
		for di in range(6):
			var q: Vector3i = pos + _DIRS6[di]
			var lq := _bl_get(world, cc, margin, q)
			if lq > 0:
				seeds[q] = lq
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
		var tabs_new: Array = pal_dirs(sec)
		var em_new := PackedByteArray()
		em_new.resize(n)
		for i in range(n):
			em_new[i] = emission(sec.pal[i])
		if s_ids == sec.ids and em_old == em_new and _tabs_same(tabs_old, tabs_new):
			continue
		var base := Vector3i(c.x * WorldTopology._SECTION, 0, c.y * WorldTopology._SECTION)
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
				if em_old[oi] == em_new[ni] and _op_cell_same(tabs_old, tabs_new, oi, ni):
					continue
				var p := Vector3i(base.x + (i & 15), sy * WorldTopology._SECTION
					+ WorldTopology._MIN_Y + (i >> 8), base.z + ((i >> 4) & 15))
				var bu: Dictionary = block_update(world, c, p, em_old[oi], em_new[ni],
					_op_max6(tabs_old, oi), _op_max6(tabs_new, ni))
				for k: int in bu.keys():
					changed[k] = true
		snaps[sy] = {"ids": sec.ids.duplicate(), "op": tabs_new, "em": em_new}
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

const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _YIELD_EVERY := 64

class _SkyState extends RefCounted:
	var c: Vector2i = Vector2i.ZERO
	var center = null
	var changed: Dictionary = {}
	var buckets: Array = []
	var opcaches: Dictionary = {}
	var skycaches: Dictionary = {}
	var ncols: Array = []
	var hmp := PackedInt32Array()
	var hp: int = 0
	var opc: Dictionary = {}
	var phase: int = 0
	var seed_k: int = 0
	var lvl: int = 0
	var margin: Dictionary = {}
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
	st.buckets.resize(MAX_LEVEL + 1)
	for lvl in range(st.buckets.size()):
		st.buckets[lvl] = []
	st.hp = WorldTopology._SECTION * 3 + 2
	st.hmp.resize(st.hp * st.hp)
	st.hmp.fill(-2147483648)
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var nc0: Vector2i = st.c + Vector2i(dx, dz)
			var col0: Variant = _col_of(world, nc0) if world.is_loaded(nc0) else null
			st.ncols.append(col0)
			if col0 == null:
				continue
			for lz0 in range(WorldTopology._SECTION):
				for lx0 in range(WorldTopology._SECTION):
					st.hmp[1 + (dx + 1) * WorldTopology._SECTION + lx0 + st.hp * (1 + (dz + 1) * WorldTopology._SECTION + lz0)] = \
							_height_or_floor(col0, col0.heightmap[lx0 + WorldTopology._SECTION * lz0])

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
	var c: Vector2i = st.c
	while st.phase == 1:
		var k: int = st.seed_k
		var dx: int = k / 3 - 1
		var dz: int = k % 3 - 1
		var col: Variant = st.ncols[k]
		if col != null:
			_sky_spread_seed_col(st, col, dx, dz)
		st.seed_k = k + 1
		if st.seed_k >= st.ncols.size():
			_seed_cols(world, st)
			st.phase = 2
			st.lvl = MAX_LEVEL
			break
		if _sky_yield(st):
			return true
	while st.lvl >= 1:
		var bucket: Array = st.buckets[st.lvl]
		while not bucket.is_empty():
			var p: Vector3i = bucket.pop_back()
			if st.lvl < MAX_LEVEL:
				var w: int = _sky_write(world, st.center, c, st.margin, p, st.lvl)
				if w == 0:
					continue
				if w == 1 and (p.x >> 4) == c.x and (p.z >> 4) == c.y:
					st.changed[WorldTopology.section_of(p.y)] = true
			if st.lvl <= 1:
				continue
			for di in range(6):
				var d: Vector3i = _DIRS6[di]
				var q: Vector3i = p + d
				var op := _op_of(world, st.opcaches, q, di)
				if op < 0 or op >= MAX_LEVEL:
					continue
				var next := st.lvl - maxi(1, op)
				if next <= 0:
					continue
				if _edge_dist(q, c) >= next:
					continue
				if _sky_of(world, st.skycaches, st.margin, q) >= next:
					continue
				st.buckets[next].append(q)
			st.pops += 1
			if st.pops % _YIELD_EVERY == 0 and _sky_yield(st):
				return true
		st.lvl -= 1
		if _sky_yield(st):
			return true
	st.phase = 3
	return false

static func _sky_spread_seed_col(st: _SkyState, col, dx: int, dz: int) -> void:
	var c: Vector2i = st.c
	var base := Vector3i((c.x + dx) * WorldTopology._SECTION, 0, (c.y + dz) * WorldTopology._SECTION)
	for lz in range(WorldTopology._SECTION):
		for lx in range(WorldTopology._SECTION):
			var h: int = _height_or_floor(col, col.heightmap[lx + WorldTopology._SECTION * lz])
			var px: int = (dx + 1) * WorldTopology._SECTION + lx + 1
			var pz: int = (dz + 1) * WorldTopology._SECTION + lz + 1
			var hi: int = maxi(maxi(h, st.hmp[px + st.hp * pz]), maxi(st.hmp[px + 1 + st.hp * pz],
					maxi(st.hmp[px - 1 + st.hp * pz], maxi(st.hmp[px + st.hp * (pz + 1)], st.hmp[px + st.hp * (pz - 1)]))))
			for wy in range(h, hi + 1):
				var sec = col.section_at(WorldTopology.section_of(wy))
				if sec == null:
					continue
				var ic: int = lx + WorldTopology._SECTION * (lz + WorldTopology._SECTION * WorldTopology.in_section(wy))
				if sec.sky[ic] < MAX_LEVEL:
					continue
				var p := Vector3i(base.x + lx, wy, base.z + lz)
				if _edge_dist(p, c) >= MAX_LEVEL:
					continue
				if _seed_useful(st.ncols, st.opc, p, c):
					st.buckets[MAX_LEVEL].append(p)

static func _seed_useful(ncols: Array, opc: Dictionary, p: Vector3i, c: Vector2i) -> bool:
	var sy := WorldTopology.section_of(p.y)
	var ly := WorldTopology.in_section(p.y)
	for di in range(6):
		var d: Vector3i = _DIRS6[di]
		if d.y != 0:
			continue
		var qx: int = p.x + d.x
		var qz: int = p.z + d.z
		var ci: int = ((qx >> 4) - (c.x - 1)) * 3 + ((qz >> 4) - (c.y - 1))
		if ci < 0 or ci >= ncols.size():
			continue
		var col: Variant = ncols[ci]
		if col == null:
			continue
		var sec: Variant = col.section_at(sy)
		if sec == null:
			continue
		if not opc.has(sec):
			opc[sec] = pal_dirs(sec)
		var tabs: Array = opc[sec]
		var tab: PackedByteArray = tabs[di]
		var i: int = (qx & 15) + WorldTopology._SECTION * ((qz & 15) + WorldTopology._SECTION * ly)
		var op: int = tab[sec.ids[i]]
		if op >= MAX_LEVEL:
			continue
		var next: int = MAX_LEVEL - maxi(1, op)
		if sec.sky[i] >= next:
			continue
		if _edge_dist(Vector3i(qx, p.y, qz), c) >= next:
			continue
		return true
	return false

static func _sky_of(world, skycaches: Dictionary, margin: Dictionary, p: Vector3i) -> int:
	if margin.has(p):
		return int(margin[p])
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = _col_of(world, c)
	if col == null:
		return -1
	var sy := WorldTopology.section_of(p.y)
	var key := Vector3i(c.x, c.y, sy)
	if not skycaches.has(key):
		var s0 = col.section_at(sy)
		skycaches[key] = s0.sky if s0 != null else PackedByteArray()
	var arr: PackedByteArray = skycaches[key]
	if arr.is_empty():
		var hm := _height_or_floor(col, col.heightmap[(p.x & 15) + WorldTopology._SECTION * (p.z & 15)])
		return MAX_LEVEL if p.y >= hm else 0
	return arr[_cell_i(p)]

static func _seed_cols(world, st: _SkyState) -> void:
	var c: Vector2i = st.c
	var side: Array[Vector2i] = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]
	for colp: Vector2i in st.cols:
		var bx: int = c.x * WorldTopology._SECTION + colp.x
		var bz: int = c.y * WorldTopology._SECTION + colp.y
		for wy in range(WorldTopology._WORLD_H):
			var p := Vector3i(bx, WorldTopology._MIN_Y + wy, bz)
			if _opaque_all(world, st.opcaches, p):
				continue
			for d: Vector2i in side:
				var q := Vector3i(p.x + d.x, p.y, p.z + d.y)
				if st.seeded.has(q):
					continue
				var lvl: int = _sky_of(world, st.skycaches, st.margin, q)
				if lvl < 2:
					continue
				if _edge_dist(q, c) >= lvl:
					continue
				st.seeded[q] = true
				st.buckets[lvl].append(q)

static func _sky_write(world, center, c: Vector2i, margin: Dictionary, p: Vector3i, lvl: int) -> int:
	var in_center := (p.x >> 4) == c.x and (p.z >> 4) == c.y
	if in_center:
		var sec0 = center.section_at(WorldTopology.section_of(p.y))
		if sec0 != null:
			var ic := _cell_i(p)
			if sec0.sky[ic] > lvl:
				return 0
			if sec0.sky[ic] == lvl:
				return 2
			sec0.sky[ic] = lvl
			return 1
	if int(margin.get(p, -1)) >= lvl:
		return 0
	margin[p] = lvl
	return 1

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
				var d: Vector3i = _DIRS6[di]
				var q: Vector3i = p + d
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
	for p: Vector2i in cols:
		var ch := sky_recolumn(world, col, p.x, p.y, diffs)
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
