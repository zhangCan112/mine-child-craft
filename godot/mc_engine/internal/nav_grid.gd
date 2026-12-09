## nav_grid.gd — internal
## 职责：nav_to 寻路包装（票 W7-02 契约 5）：AStarGrid2D 2D 平面近似——网格 = 实体区块 ±1（48×48）懒建 + 脏标记（chunk_ready / block_edited / 列加载状态惰性核对）；票 R2-12：列扫描结果按 [原点, 底 y, 头高] 进程内共享 + 按格缓存，列就绪只对「建表时未加载」的列作废；
##   可走格 = 脚下实心 + 头上 ceil(hitbox.y) 格 light_opacity < 15；步进上 > +1 记跳、下 < −3 不可达；每 tick 取下一路点写 _wish
## interface: nav_to / stop_nav / progress / dispose（每实体一实例，挂 McEntity._nav；非公开面）
## 依赖: Mc（world：get_block / chunk_ready；events：block_edited）、world_topology（floor_pos / chunk_of）、McEntity
## 可测性: headless GUT（tests/unit/test_goal_selector.gd ⑦ 平地 / 高墙 / stop_nav）
## 禁止事项: 无 class_name（T2）；不用 NavigationServer3D / NavigationAgent3D（API §7 必须经封装）；M1 不爬墙、flyer 不网格寻路（W _wish 直写）
extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")

# 结构常量（T3 file_allow[nav_grid.gd] 登记）：48 = 区块 ±1 三区块边长；64 = 路径点上限（结构上 ≤ 64 格即满足 2 ms 预算）；
# 0.3 = 路点出列距；8 = 地面扫描带半径（格）
const GRID_SIZE := 48
const PATH_MAX := 64
const WAYPOINT_EPS := 0.3
const SCAN_BAND := 8
# 网格覆盖的区块边长 = 实体区块 ±1（结构常量，票 R2-12：置脏判定用）
const GRID_CHUNKS := 3

var _e: McEntity = null
var _astar: AStarGrid2D = null
var _walk: Dictionary = {}  # Vector2i 格号 → bool 可走
var _ground: Dictionary = {}  # Vector2i 格号 → int 站立格 y（脚下实心的上一格）
var _origin := Vector2i.ZERO  # 网格原点区块（区块 − 1）
var _base_y := 0
var _path: Array[Dictionary] = []  # [{pos: Vector3, jump: bool}]
var _active := false
var _dirty := true
var _evt_sub := -1


func _init(e: McEntity) -> void:
	_e = e
	if _live == 0:
		_ground_cache.clear()  # 此前无实例收 chunk_ready / block_edited ⇒ 缓存新鲜度无人担保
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


# 集成收口（W10）：chunk_ready(cx, cz) 带两参，原 0 参签名致信号回调报错且网格从不失效——补可选参数
# 票 R2-12 ③：只在本网格覆盖的 3×3 区块内才置脏。此前任一列就绪（走动时每秒都有）⇒ 全部带寻路的实体下一次 nav_to
# 各重建一次 48×48 网格（实测单实体 tick 尖峰 12 / 40–68 ms，剖析见 entity_probe）
# 票 R2-12 甲② B（按需作废）：建表时已加载的列再发就绪不算变化——只有「建表时未加载、如今就绪」的列才置脏。
# 行为口径：新列就绪后网格把它当「可走」要等到下一次重建（此前是任意列就绪都重建，反而更快顺手刷新）
# 本回调只管本实例的脏标记；共享缓存（按格 / 列扫描结果）的作废统一由 McWorld 经下面的 invalidate_* 静态函数通知，不两边都作废
func _mark_dirty(cx: int = 0, cz: int = 0) -> void:
	if cx < _origin.x or cz < _origin.y or cx >= _origin.x + GRID_CHUNKS or cz >= _origin.y + GRID_CHUNKS:
		return
	if not bool(_grid_loaded.get(Vector2i(cx, cz), false)):
		_dirty = true


# 方块被改（非 generation 写入才派发）：只置本实例的脏标记；缓存作废走 McWorld → invalidate_cell
func _on_block_edited(pos: Vector3i, _old, _new, _cause) -> void:
	var c := _Topo.chunk_of(pos)
	if c.x >= _origin.x and c.y >= _origin.y and c.x < _origin.x + GRID_CHUNKS and c.y < _origin.y + GRID_CHUNKS:
		_dirty = true


# ===== 缓存作废入口（票 R2-12 甲② D；McWorld 调用——public 通知 internal 的公开静态函数，零 seam）=====

# 一格被写（任何 cause，含 generation）：作废该格及上下相邻格的按格缓存、覆盖它的列扫描缓存。
# 未加载的列（含正在生成的列）直接返回：它的格从没进过按格缓存（_cell_flags 对未加载列不入缓存），覆盖它的列扫描缓存
# 也只记了「该列未加载」这一事实，仍然成立——生成期每列要写上千格，这里必须零开销
static func invalidate_cell(pos: Vector3i) -> void:
	var c := Vector2i(pos.x >> 4, pos.z >> 4)
	if not Mc.world.is_loaded(c):
		return
	var col: Variant = _cell_cache.get(c)
	if col is Dictionary:
		for dy in range(-1, 2):
			(col as Dictionary).erase(Vector3i(pos.x, pos.y + dy, pos.z))
	_invalidate(c.x, c.y)


# 一列被卸载：作废该列按格缓存、覆盖它的列扫描缓存
static func invalidate_column(cx: int, cz: int) -> void:
	_cell_cache.erase(Vector2i(cx, cz))
	_invalidate(cx, cz)


# 世界结束：整表作废
static func invalidate_all() -> void:
	_ground_cache.clear()
	_cell_cache.clear()


# 实装 nav_to：目标格不可走 → 取最近可走邻格（半径 2 环内）；不可达 → nav_finished(false) + _wish 清零
func nav_to(target: Vector3) -> void:
	_refresh()
	var from := _cell_of(_e.global_position)
	var to := _cell_of(target)
	# 票 W8-01：起 / 终点格出 48×48 网格界（远处实体 / 目标）→ 不可达（AStarGrid2D 越界查询会
	# push engine error，须在 get_id_path 前拦截）
	if not (_in_bounds(from) and _in_bounds(to)):
		_fail()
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
	# 步进校验：上一步 > +1 → 该路点记跳请求；下 < −3 → 不可达（M1 近似，爬墙 M3）
	_path.clear()
	var prev_g := _ground_of(from)
	for id in ids:
		var g := _ground_of(id)
		var jump := false
		if id != from:
			var d := g - prev_g
			if d > 1 or d < -3:
				_fail()  # 高差越界（上 > +1 / 下 < −3）→ 不可达
				return
			jump = d == 1
		_path.append({"pos": Vector3(float(_origin.x + id.x) + 0.5, float(g),
			float(_origin.y + id.y) + 0.5), "jump": jump})
		prev_g = g
	if _path.size() <= 1:
		# 起点即终点（或不可走）：立刻到点
		_path.clear()
		_active = false
		_e._wish = Vector3.ZERO
		_e._nav_finish(true)
		return
	_active = true
	_step()  # 立刻写一帧 _wish，决策刻前不空转


func stop_nav() -> void:
	_path.clear()
	_active = false
	_e._wish = Vector3.ZERO


# 每 tick（积分前）推进路点：出列距 < 0.3；写水平 _wish；高差 +1 路点置跳请求；走完发 nav_finished(true)
func progress() -> void:
	if not _active:
		return
	var p := _e.global_position
	while not _path.is_empty():
		var wp: Dictionary = _path[0]
		var wpos: Vector3 = wp.pos
		var dh := Vector2(p.x - wpos.x, p.z - wpos.z).length()
		if dh < WAYPOINT_EPS:
			_path.pop_front()
		else:
			break
	if _path.is_empty():
		_active = false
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


func _fail() -> void:
	_path.clear()
	_active = false
	_e._wish = Vector3.ZERO
	_e._nav_finish(false)


# 懒建：实体区块 / 底 y 变化或脏 → 重建（48×48 列扫描）。
# 票 R2-12 ③：列扫描结果按 [网格原点, 底 y, 头高] 进程内共享缓存（_ground_cache）——同一群 / 同一地表高度的实体共用一份，
# 只有首个到达的实体付扫描钱；可走集仍按本实体 _base_y 带宽逐格判定，结果与逐实体扫描逐格相同。
# 票 R2-12 甲② D（按格缓存）：扫描里每一格的「非空气 / 头部可穿过」记在 _cell_cache（列 → {y: 位}），全部实体共享；
# block_edited 作废该格 ± 1、列就绪作废整列、换世界 / 无实例观察期整表作废。判定式与原先直接读格逐格相同
static var _ground_cache: Dictionary = {}  # Array[org: Vector2i, base_y: int, hh: int] → {ground: Dictionary, unloaded: Dictionary}
static var _cache_world = null
static var _live: int = 0  # 存活实例数：归零期间无人收世界事件 ⇒ 下一个实例建立时整表作废（防用到无人失效的旧缓存）
static var _cell_cache: Dictionary = {}  # 列 Vector2i → {Vector3i 格: int}；位 1 = 非空气 · 位 2 = 头部可穿过（空气或 light_opacity < 15）
static var _cell_cache_enabled: bool = true  # 按格缓存开关（单测对照：关 = 每格直读，结果逐格相同）
const _CELL_CACHE_MAX_COLS: int = GRID_SIZE * GRID_SIZE  # 列数上限（走远路不回收的旧列整表清一次；结构上限）

# 本网格 3×3 区块在上次建表时是否已加载（B：列就绪只在「当时未加载」时才算变化）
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
		ground_v = null  # 共享项建表时未加载的列如今已加载 ⇒ 不再适用，重建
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
	# 邻格高差 > +1 且无跳可达 / < −3 不可达的近似：交给路径步进校验（nav_to 内）


# 本网格 3×3 区块的加载状态与上次建表时一致？（列卸载没有事件 ⇒ 每次 nav_to 惰性核对；9 次查询）
func _loaded_state_same() -> bool:
	for c_v: Variant in _grid_loaded.keys():
		if bool(_grid_loaded[c_v]) != Mc.world.is_loaded(c_v):
			return false
	return not _grid_loaded.is_empty()


# 共享缓存项里「建表时未加载」的列是否至今仍未加载
static func _unloaded_still(unloaded: Dictionary) -> bool:
	for c_v: Variant in unloaded.keys():
		if Mc.world.is_loaded(c_v):
			return false
	return true


# 摘除覆盖区块 (cx, cz) 的缓存组（原点 o 覆盖 ⇔ o ≤ c ≤ o + 2）；调用方只有 invalidate_cell / invalidate_column
static func _invalidate(cx: int, cz: int) -> void:
	for key_v: Variant in _ground_cache.keys():
		var org: Vector2i = (key_v as Array)[0]
		if cx < org.x or cz < org.y or cx > org.x + GRID_CHUNKS - 1 or cz > org.y + GRID_CHUNKS - 1:
			continue
		_ground_cache.erase(key_v)


# 站立格 y 扫描：从 _base_y + 带半径向下找脚下实心 + 头上可穿过（非实心且 light_opacity < 15）；带内无 → 哨兵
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


# 一格的两个事实（位 1 = 非空气 · 位 2 = 头部可穿过）：未加载列 = 实心且不入缓存（原 _solid 口径）；
# 已加载列先查按格缓存，未命中经 Mc.world.get_block 现算并入缓存。开关关 = 每格直读（单测对照）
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


# 网格界内（0..GRID_SIZE-1；界外查询引擎报错）
func _in_bounds(c: Vector2i) -> bool:
	return c.x >= 0 and c.y >= 0 and c.x < GRID_SIZE and c.y < GRID_SIZE


func _ground_of(cell: Vector2i) -> int:
	return int(_ground.get(cell, _base_y - SCAN_BAND - 1))


# 最近可走邻格：目标格不可走时在半径 2 环内找（找不到 → 哨兵 x）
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
