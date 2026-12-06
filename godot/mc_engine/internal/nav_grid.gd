## nav_grid.gd — internal
## 职责：nav_to 寻路包装（票 W7-02 契约 5）：AStarGrid2D 2D 平面近似——网格 = 实体区块 ±1（48×48）懒建 + 脏标记（chunk_ready / block_edited）；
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
	if Mc.world != null:
		Mc.world.chunk_ready.connect(_mark_dirty)
	if Mc.events != null:
		_evt_sub = Mc.events.on(&"block_edited", _on_block_edited)


func dispose() -> void:
	if Mc.world != null and Mc.world.chunk_ready.is_connected(_mark_dirty):
		Mc.world.chunk_ready.disconnect(_mark_dirty)
	if _evt_sub >= 0 and Mc.events != null:
		Mc.events.off(_evt_sub)
		_evt_sub = -1


# 集成收口（W10）：chunk_ready(cx, cz) 带两参，原 0 参签名致信号回调报错且网格从不失效——补可选参数
func _mark_dirty(_cx: int = 0, _cz: int = 0) -> void:
	_dirty = true


func _on_block_edited(_pos: Vector3i, _old, _new, _cause) -> void:
	_dirty = true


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


# 懒建：实体区块 / 底 y 变化或脏 → 重建（48×48 列扫描）
func _refresh() -> void:
	var c := _Topo.chunk_of(_Topo.floor_pos(_e.global_position))
	var org := c - Vector2i.ONE
	var by := _Topo.floor_pos(_e.global_position).y
	if _astar != null and not _dirty and org == _origin and by == _base_y:
		return
	_dirty = false
	_origin = org
	_base_y = by
	_astar = AStarGrid2D.new()
	_astar.region = Rect2i(Vector2i.ZERO, Vector2i(GRID_SIZE, GRID_SIZE))
	_astar.cell_size = Vector2(1, 1)
	_astar.update()
	_walk.clear()
	_ground.clear()
	for gx in GRID_SIZE:
		for gz in GRID_SIZE:
			var cell := Vector2i(gx, gz)
			var g := _ground_y(_origin.x + gx, _origin.y + gz)
			if g <= _base_y - SCAN_BAND - 1:
				_walk[cell] = false
				_astar.set_point_solid(cell, true)
				continue
			_walk[cell] = true
			_ground[cell] = g
	# 邻格高差 > +1 且无跳可达 / < −3 不可达的近似：交给路径步进校验（nav_to 内）


# 站立格 y 扫描：从 _base_y + 带半径向下找脚下实心 + 头上可穿过（非实心且 light_opacity < 15）；带内无 → 哨兵
func _ground_y(x: int, z: int) -> int:
	var hh := ceili(_e.def.hitbox.y)
	var y := _base_y + SCAN_BAND
	while y >= _base_y - SCAN_BAND:
		if _solid(Vector3i(x, y - 1, z)):
			var head_ok := true
			for dy in hh:
				var st := Mc.world.get_block(Vector3i(x, y + dy, z))
				if st.is_air():
					continue
				var bd := Mc.blocks.get_def(st.def_id)
				if bd != null and bd.light_opacity >= 15:
					head_ok = false
					break
			if head_ok:
				return y
			return _base_y - SCAN_BAND - 1
		y -= 1
	return _base_y - SCAN_BAND - 1


func _solid(pos: Vector3i) -> bool:
	if not Mc.world.is_loaded(_Topo.chunk_of(pos)):
		return true  # 未加载列按不可走
	return not Mc.world.get_block(pos).is_air()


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
