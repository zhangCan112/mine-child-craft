extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")

const MAX_LEVEL := 15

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
			var op := pal_opacity(sec)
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

static func sky_recolumn(world, col, lx: int, lz: int) -> Dictionary:
	var changed: Dictionary = {}
	var lvl := MAX_LEVEL
	for sy in range(Column._SECTION_COUNT - 1, -1, -1):
		var sec = col.section_at(sy)
		var vals := PackedByteArray()
		vals.resize(WorldTopology._SECTION)
		var op := pal_opacity(sec) if sec != null else PackedByteArray()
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
				sec.sky[i] = vals[ly]
				any = true
		if any:
			changed[sy] = true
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

static func _op_of(world, opcaches: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = _col_of(world, c)
	if col == null:
		return -1
	var sy := WorldTopology.section_of(p.y)
	var key := Vector3i(c.x, c.y, sy)
	var sec = col.section_at(sy)
	if not opcaches.has(key):
		opcaches[key] = [pal_opacity(sec) if sec != null else PackedByteArray(),
			sec.ids if sec != null else PackedByteArray()]
	var entry: Array = opcaches[key]
	if (entry[0] as PackedByteArray).is_empty():
		return 0
	var in_c := WorldTopology.in_chunk(p)
	var i: int = in_c.x + WorldTopology._SECTION * (in_c.z
		+ WorldTopology._SECTION * WorldTopology.in_section(p.y))
	var tab: PackedByteArray = entry[0]
	var ids: PackedByteArray = entry[1]
	return tab[ids[i]]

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
	var dirs: Array[Vector3i] = [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
		Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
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
			for d: Vector3i in dirs:
				var q: Vector3i = p + d
				var op := _op_of(world, opcaches, q)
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
	var dirs: Array[Vector3i] = [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
		Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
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
			for d: Vector3i in dirs:
				var q: Vector3i = p + d
				var op := _op_of(world, st.opcaches, q)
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
	for d: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var qx: int = p.x + d.x
		var qz: int = p.z + d.y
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
			opc[sec] = pal_opacity(sec)
		var tab: PackedByteArray = opc[sec]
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
			if _op_of(world, st.opcaches, p) >= MAX_LEVEL:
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

static func relight(world, c: Vector2i, cols: Array, need_block: bool = true) -> Dictionary:
	var changed: Dictionary = {}
	var col = _col_of(world, c)
	if col == null:
		return changed
	for p: Vector2i in cols:
		var ch := sky_recolumn(world, col, p.x, p.y)
		for k: int in ch.keys():
			changed[k] = true
	if not need_block:
		return changed
	var bch := block_apply(world, c)
	for k: int in bch.keys():
		changed[k] = true
	var sch := sky_spread(world, c, cols)
	for k: int in sch.keys():
		changed[k] = true
	return changed
