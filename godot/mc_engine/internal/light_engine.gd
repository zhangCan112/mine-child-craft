## light_engine.gd — internal
## 职责：光照引擎（票 W5-01）：天光几何值纵向直灌（light_opacity 自顶向下衰减）+ 编辑后天光列重算 +
##       relight 合并入口；方块光只做全 0 占位（BFS 归 W5-02）
## interface: static MAX_LEVEL / pal_opacity(sec) / sky_apply(col) / sky_recolumn(world, col, lx, lz) / block_apply(world, c) / relight(world, c, cols)
## 依赖: internal/{chunk_column,world_topology}（结构常量）、Mc.blocks（light_opacity 查询，未注册回 15）
## 可测性: 纯静态函数、可脱离 SceneTree 单测（tests/unit/test_light_engine.gd 自建列直测）
## 禁止事项: 无 class_name；不做横向天光 / 定向不透明度 / 昼夜系数 / lit（M2 / W5-02）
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


# 方块光（本票占位）：该列非空区段 block_light 全 0；W5-02 换 BFS。
static func block_apply(world, c: Vector2i) -> Dictionary:
	var col = world._column_at(c)
	if col == null:
		return {}
	for sy in range(Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		sec.block_light.fill(0)
	return {}


# 编辑结算入口：cols = 本区块内待重算的局部 (lx, lz) 集合 → 各列 sky_recolumn + 本区块 block_apply，
# 合并返回变化区段集合 {sy: true}。
static func relight(world, c: Vector2i, cols: Array) -> Dictionary:
	var changed: Dictionary = {}
	var col = world._column_at(c)
	if col == null:
		return changed
	for p: Vector2i in cols:
		var ch := sky_recolumn(world, col, p.x, p.y)
		for k: int in ch.keys():
			changed[k] = true
	block_apply(world, c)
	return changed
