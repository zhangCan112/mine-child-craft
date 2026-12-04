## light_engine.gd — internal
## 职责：光照引擎（票 W5-01/02）：天光几何值纵向直灌（light_opacity 自顶向下衰减）+ 编辑后天光列重算 +
##       方块光整区块重算（3×3 邻区块发光格种子、每格 −1 BFS、只写中心区块、桶队列）
## interface: static MAX_LEVEL / pal_opacity(sec) / emission(state) / opacity(state) / sky_apply(col) / sky_recolumn(world, col, lx, lz) / block_apply(world, c)（边距剪枝）/ relight(world, c, cols, need_block := true)
## 依赖: internal/{chunk_column,world_topology}（结构常量）、Mc.blocks（light_opacity 查询，未注册回 15）
## 可测性: 纯静态函数、可脱离 SceneTree 单测（tests/unit/test_light_engine.gd、test_block_light.gd 自建列直测）
## 禁止事项: 无 class_name；不做横向天光 / 定向不透明度 / 减光反向传播 / 增量去重 / Light3D（M2）
extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")

const MAX_LEVEL := 15


# 调色板 → 每槽不透明度表：槽 0 = 空气 → 0；其余查 Mc.blocks.get_def(id).light_opacity
#（未注册 id 由 get_def 回占位 def，其 light_opacity 缺省 15 = 视作不透明）。每次重算现算，不缓存跨 tick。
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


# 天光直灌：逐列自顶向下 lvl = 15；每格 op ≥ 15 → lvl = 0，否则 lvl = max(0, lvl − op)；
# 先更新再写 sec.sky。区段为 null 时该列 lvl 不变、不写。
static func sky_apply(col) -> void:
	var lvls := PackedInt32Array()
	lvls.resize(WorldTopology._SECTION * WorldTopology._SECTION)
	lvls.fill(MAX_LEVEL)
	for sy in range(Column._SECTION_COUNT - 1, -1, -1):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var op := pal_opacity(sec)
		for x in range(WorldTopology._SECTION):
			for z in range(WorldTopology._SECTION):
				var ci: int = x + WorldTopology._SECTION * z
				var lvl: int = lvls[ci]
				for ly in range(WorldTopology._SECTION - 1, -1, -1):
					var o: int = op[sec.ids[x + WorldTopology._SECTION * (z + WorldTopology._SECTION * ly)]]
					if o >= MAX_LEVEL:
						lvl = 0
					else:
						lvl = maxi(0, lvl - o)
					sec.sky[x + WorldTopology._SECTION * (z + WorldTopology._SECTION * ly)] = lvl
				lvls[ci] = lvl


# 重算单列（局部坐标 lx, lz）跨 24 区段：与 sky_apply 同口径，只对比 + 写回有变化区段；
# 返回变化区段集合 {sy: true}（空区段无存储，不进集合）。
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


# 状态发光等级（票 W5-02 契约 1）：lit 真 且 def.light_emission_lit ≥ 0 → light_emission_lit；
# 否则 light_emission；未注册（def null）→ 0
static func emission(state: McBlockState) -> int:
	var d := state.def()
	if d == null:
		return 0
	if state.get_prop(&"lit") == true and d.light_emission_lit >= 0:
		return d.light_emission_lit
	return d.light_emission


# 状态不透明度（W5 审查 §3 edit 短路用）：空气 → 0；未注册（def null）→ MAX_LEVEL（与 pal_opacity 占位 def 缺省 15 同口径）
static func opacity(state: McBlockState) -> int:
	if state == null or state.is_air():
		return 0
	var d := state.def()
	return MAX_LEVEL if d == null else d.light_opacity


# 格到中心区块盒（水平）的切比雪夫距离（区内 0）——边距剪枝判据：d ≥ lvl 的格不可能影响中心区块
static func _edge_dist(p: Vector3i, c: Vector2i) -> int:
	var lo_x: int = c.x * WorldTopology._SECTION
	var lo_z: int = c.y * WorldTopology._SECTION
	var dx: int = maxi(0, maxi(lo_x - p.x, p.x - (lo_x + WorldTopology._SECTION - 1)))
	var dz: int = maxi(0, maxi(lo_z - p.z, p.z - (lo_z + WorldTopology._SECTION - 1)))
	return maxi(dx, dz)


# 光照查询缝：列缺失 / 区段未建 / 越界 y → null（调用方按空气 op 0 处理）
static func _op_of(world, opcaches: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = world._column_at(c)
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


# 方块光（票 W5-02 契约 1）：整区块重算——种子 = 3×3 邻区块（is_loaded 才算）全部发光格；
# 中心列非空区段先 fill(0)；桶队列（MAX_LEVEL + 1 个桶，lvl 高→低弹出）6 邻 BFS、
# next = lvl − max(1, op)、op ≥ 15 不进入；只写中心区块 block_light（种子格入桶时同样按出队写）；
# 边距区（非中心格 / 中心空区段格）走 Dictionary[Vector3i → best] 只作传播连续性。
# W5 审查 §3 边距剪枝：到中心区块盒的切比雪夫距离 ≥ 自身等级的格（种子 / 扩展）够不到中心 → 不入桶。
# 返回变化区段集合 {sy: true}。
static func block_apply(world, c: Vector2i) -> Dictionary:
	var center = world._column_at(c)
	if center == null:
		return {}
	var changed: Dictionary = {}
	for sy in range(Column._SECTION_COUNT):
		var sec = center.section_at(sy)
		if sec != null:
			sec.block_light.fill(0)
	# 种子：3×3 邻列非空区段，调色板 emission > 0 的索引扫 ids 命中格入桶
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
			var col = world._column_at(nc)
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
						continue  # 边距剪枝：种子距中心区块盒 ≥ 自身等级 → 够不到中心
					buckets[e2].append(p)
	# 桶队列 BFS：lvl 高→低弹出 ⇒ 每格首次写入即最大值
	var margin: Dictionary = {}
	var dirs: Array[Vector3i] = [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
		Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
	for lvl in range(MAX_LEVEL, 0, -1):
		var bucket: Array = buckets[lvl]
		while not bucket.is_empty():
			var p: Vector3i = bucket.pop_back()
			# 写入本格（中心区块非空区段才落存储；边距区 / 空区段格记 margin 去重）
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
					continue  # 边距剪枝：next 级传不到中心区块（每步 ≥ −1）的边距格不入桶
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


# 区段内格索引（i = x + 16 * (z + 16 * ly)，世界坐标 → 调 world._cell_index 口径）
static func _cell_i(p: Vector3i) -> int:
	return (p.x & 15) + WorldTopology._SECTION * ((p.z & 15)
		+ WorldTopology._SECTION * WorldTopology.in_section(p.y))


# 编辑结算入口：cols = 本区块内待重算的局部 (lx, lz) 集合 → 各列 sky_recolumn + （need_block 时）本区块 block_apply，
# 合并返回变化区段集合 {sy: true}。need_block = false：W5 审查 §3 短路——编辑未改发光（emission 新旧相同）只重算天光列。
static func relight(world, c: Vector2i, cols: Array, need_block: bool = true) -> Dictionary:
	var changed: Dictionary = {}
	var col = world._column_at(c)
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
	return changed
