## light_engine.gd — internal
## 职责：光照引擎（票 W5-01/02）：天光几何值纵向直灌（light_opacity 自顶向下衰减）+ 编辑后天光列重算 +
##       方块光整区块重算（3×3 邻区块发光格种子、每格 −1 BFS、只写中心区块、桶队列）
## interface: static MAX_LEVEL / pal_opacity(sec) / emission(state) / opacity(state) / sky_apply(col) / sky_recolumn(world, col, lx, lz) / block_apply(world, c)（边距剪枝）/ sky_spread(world, c)（横向传播，R2-02）/ sky_spread_new(world, c) + sky_spread_step(world, st, allow_yield)（可续版，R2-13）/ relight(world, c, cols, need_block := true)
## 依赖: internal/{chunk_column,world_topology,frame_scheduler（可续 sky_spread 问切片预算）}（结构常量）、Mc.blocks（light_opacity 查询，未注册回 15）
## 可测性: 纯静态函数、可脱离 SceneTree 单测（tests/unit/test_light_engine.gd、test_block_light.gd 自建列直测；R2-13 可续等价例在 test_light_engine）
## 禁止事项: 无 class_name；不做定向不透明度 / 减光反向传播 / 增量去重 / Light3D（M2）；横向天光仅 sky_spread（R2-03 整列 BFS 归 M2）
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
# 票 R2-13 ②：可续版 sky_apply_new / sky_apply_step——按区段（24 个）推进，每做完一个区段问一次切片预算；
# 逐列的 lvl 跨区段继续住状态里，结果与一次性执行逐字节相同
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


# 推进；真 = 已到让出点、未完；假 = 完成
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


# 列查询缝（T8 param_seams 登记处：world._column_at 本文件只此一处，其余经本函数）
static func _col_of(world, c: Vector2i) -> Variant:
	return world._column_at(c)


# 光照查询缝：列缺失 / 区段未建 / 越界 y → null（调用方按空气 op 0 处理）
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


# 方块光（票 W5-02 契约 1）：整区块重算——种子 = 3×3 邻区块（is_loaded 才算）全部发光格；
# 中心列非空区段先 fill(0)；桶队列（MAX_LEVEL + 1 个桶，lvl 高→低弹出）6 邻 BFS、
# next = lvl − max(1, op)、op ≥ 15 不进入；只写中心区块 block_light（种子格入桶时同样按出队写）；
# 边距区（非中心格 / 中心空区段格）走 Dictionary[Vector3i → best] 只作传播连续性。
# W5 审查 §3 边距剪枝：到中心区块盒的切比雪夫距离 ≥ 自身等级的格（种子 / 扩展）够不到中心 → 不入桶。
# 返回变化区段集合 {sy: true}。
static func block_apply(world, c: Vector2i) -> Dictionary:
	var center = _col_of(world, c)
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


# 高度图取值：全空列 heightmap = 0（_recompute_heightmap「全空 = 0」）但空气实际延到世界底 → 回 _MIN_Y
static func _height_or_floor(col, hm: int) -> int:
	if hm == 0 and col.section_at(0) == null:
		return WorldTopology._MIN_Y
	return hm


# 天光横向传播（票 R2-02 PO「檐下全黑」）：中心区块 3×3 邻列已加载为前提。种子 = 邻列直灌 15 且 y ∈ [h, hi] 的格
#（h = 本格高度图 = 首个空气格；hi = 本格与 4 水平邻格高度图最大值——更高处四邻皆 15 无需传播）；
# 6 邻 BFS、next = lvl − max(1, op)、op ≥ 15 不进入；只写中心区块非空区段 sky（取 max，直灌值不被压低），
# 边距区（非中心 / 空区段）走 Dictionary 只作传播连续性；边距剪枝同 block_apply。返回变化区段集合 {sy: true}。
# 口径：每格 −1（原版 15 直下不衰减已由 sky_apply 列直灌覆盖）。
static func sky_spread(world, c: Vector2i) -> Dictionary:
	var st := sky_spread_new(world, c)
	while sky_spread_step(world, st, false):
		pass
	return st.changed


# 票 R2-13：可续的 sky_spread——状态住 _SkyState；sky_spread_step 从上次停处继续，到让出点返回真（暂停），做完返回假。
# 让出点只落在自然边界：种子按 3×3 的 9 个列逐列入桶、BFS 每弹 64 格与每个亮度级结束；弹出入桶的先后与一次性执行逐格相同
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _YIELD_EVERY := 64  # t3:allow 64 = BFS 每弹出 64 格查一次切片预算（剖析结构常量，非玩法数值；票 R2-13）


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
	var phase: int = 0  # 0 待初始化 · 1 入种 · 2 BFS · 3 完成
	var seed_k: int = 0
	var lvl: int = 0
	var margin: Dictionary = {}
	var pops: int = 0
	var force_yield: bool = false  # 单测：每个让出点都让
	var allow_yield: bool = false  # 由调度器 job 驱动时为真（问 should_yield）


static func sky_spread_new(world, c: Vector2i) -> _SkyState:
	var st := _SkyState.new()
	st.c = c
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
	st.hmp.fill(-2147483648)  # t3:allow INT32_MIN 高度图哨兵（未加载邻格不抬高 hi；非玩法数值，票 R2-03）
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


# 推进一步；真 = 已到让出点、未完（调用方绑成下一段再推）；假 = 完成（结果在 st.changed）。
# 中心列已被卸出世界（表里不再是它）→ 直接结束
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
				if not _sky_write(world, st.center, c, st.margin, p, st.lvl):
					continue
				if (p.x >> 4) == c.x and (p.z >> 4) == c.y:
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


# 入种一个列（原 dx 外层 / dz 内层嵌套循环的循环体，逐字相同）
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


# 票 R2-03 种子预筛（原实现每列 35–53 ms，是走动卡顿主因）：15 级种子只对"某个水平邻格能被它照亮"的格有用——
# 上邻直灌 15 / 下邻实心或直灌 15 恒不入桶；3×3 之外的格 edge_dist ≥ 17 > 14 恒被剪枝。故先用 3×3 列的
# 区段数组直读（无 Dictionary 缓存）判定必要性，只把有用的种子入桶；判据与下方扩展逐项同口径，多推的
# 种子扩展为空、结果不变（margin 只会让更多邻格被跳过 = 预筛的过近似方向）。邻列高度图先摊平成 50×50
# 垫片（3 列 × 16 + 外圈各 1 格；格 (lx,lz) 落在 1 + (dx+1)·16 + lx）。
# 票 R2-03 种子预筛：15 级种子 p 的 4 个水平邻格 q 中，是否存在按下方 BFS 扩展口径会被入桶的格——
# q 在 3×3 内且列已加载、区段非空（空区段格天光恒 15 / 未加载 op = −1，均不入桶）、
# op < 15 且 sky(q) < 15 − max(1, op) 且 edge_dist(q) < 该值。只读，不写任何存储。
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
# 格当前天光（传播用）：边距字典优先 → 中心非空区段 sky → 邻列非空区段 sky → 空区段按高度图（≥ 15 / < 0）→ 未加载 -1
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


# 写入格天光（只升不降）：中心区块非空区段写存储；其余记 margin；返回是否接受（已 ≥ lvl → false）
static func _sky_write(world, center, c: Vector2i, margin: Dictionary, p: Vector3i, lvl: int) -> bool:
	var in_center := (p.x >> 4) == c.x and (p.z >> 4) == c.y
	if in_center:
		var sec0 = center.section_at(WorldTopology.section_of(p.y))
		if sec0 != null:
			var ic := _cell_i(p)
			if sec0.sky[ic] >= lvl:
				return false
			sec0.sky[ic] = lvl
			return true
	if int(margin.get(p, -1)) >= lvl:
		return false
	margin[p] = lvl
	return true


# 编辑结算入口：cols = 本区块内待重算的局部 (lx, lz) 集合 → 各列 sky_recolumn + （need_block 时）本区块 block_apply，
# 合并返回变化区段集合 {sy: true}。need_block = false：W5 审查 §3 短路——编辑未改发光（emission 新旧相同）只重算天光列。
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
	# R2-02：横向天光随列变化重传播（檐下 / 挖开洞穴口）
	var sch := sky_spread(world, c)
	for k: int in sch.keys():
		changed[k] = true
	return changed
