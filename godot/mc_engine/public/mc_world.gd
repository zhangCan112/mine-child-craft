## mc_world.gd — public
## 职责：McWorld 服务（Mc.world）：区块数据门面 + 坐标换算 + 编辑入口（engine-api §3.1 十八成员，W8-02 加 explode）；fluid_level 静态水口径 + 引擎持有 WorldEnvironment（票 W6-03 水下视觉切换；票 G-02：环境实例化 + 天空色随昼夜 + 距离雾随视距；票 R3-03 C4：WorldEnv 取 mc_world.tscn 子场景，缺则 new）
## interface: seed / spawn_point / block_material / get_block / edit / fill / explode / get_container / get_block_light / get_sky_light / fluid_level / raycast / is_loaded / chunk_of / stream_around / ready_at / register_generator / chunk_ready
## 依赖: Mc（AIR 归属）、McBlockState / McRayHit、internal/{world_topology,section,chunk_column,one_shot,block_updates,break_settlement,placeholder_atlas,nav_grid（缓存作废通知）}
## 可测性: headless GUT（tests/unit/test_chunk_column.gd 走 Mc.world 路径）
## 禁止事项: 不在公开签名出现 Section / ChunkColumn 类型名；生成 / 光照 / 流式各归其票
class_name McWorld
extends Node

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _VolumeDda := preload("res://mc_engine/internal/volume_dda.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _BlockUpdates := preload("res://mc_engine/internal/block_updates.gd")
const _BreakSettlement := preload("res://mc_engine/internal/break_settlement.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
# 票 W8-02：爆炸结算（internal/explosion 静态函数，本类只转发——API §3.1 explode）
const _Explosion := preload("res://mc_engine/internal/explosion.gd")
# 票 W6-03 契约 5：水下视觉环境资源（颜色住 .tres，不在 T3 扫描面）
# 票 G-02 契约 ①：两份 .tres 只作模板——运行期只改 _ensure_env 建的实例（_env_day / _env_under），不写共享资源
const _EnvDay := preload("res://mc_engine/internal/env/day.tres")
const _EnvUnder := preload("res://mc_engine/internal/env/underwater.tres")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")  # 票 G-02：天空两色 rule 读取
# 票 G-02 契约 ③：雾程 = 起点在加载区外沿 (R + 0.5) 区块处、往回 0.5 区块起雾（结构缺省，非原版数）
const _FOG_END_BLOCKS := 0.5  # t3:allow 0.5 区块 = 雾终点的半格余量（结构缺省，票 G-02 契约 ③）
const _FOG_LENGTH_BLOCKS := 1.5  # t3:allow 1.5 区块 = 雾程长度 24 格（结构缺省，票 G-02 契约 ③）
const _CAM_FAR_BLOCKS := 2  # t3:allow 2 区块 = 相机远裁剪面在雾终点之外的余量（结构缺省，票 G-02 契约 ④）
# 票 R2-02：材质 atlas 缝缺省 = 程序化占位图集（零包 / TrialPack）
const _PlaceholderAtlas := preload("res://mc_engine/internal/placeholder_atlas.gd")
const _NavCache := preload("res://mc_engine/internal/nav_grid.gd")  # 票 R2-12 甲②：写格 / 卸列 / 世界结束 → 通知寻路缓存作废（静态函数）

signal chunk_ready(cx: int, cz: int)

# 票 W4-05：带不变量属性复位 getter-only（外部赋值 = 编译错误；引擎内写入点走 _set_seed / _set_spawn_point）
var seed: int:
	get:
		return _seed
var spawn_point: Vector3:
	get:
		return _spawn_point
var block_material: ShaderMaterial:
	get:
		return _block_material

var _seed: int = 0
var _spawn_point: Vector3 = Vector3.ZERO
var _block_material: ShaderMaterial = preload("res://mc_engine/internal/chunk_material.tres")

var _columns: Dictionary = {}
var _generators: Array = []
# 票 W4-05：生成器归属包（与 _generators 平行；_loading_id 由 McPacks._begin_pack 协议驱动，卸载 _rollback）
var _gen_owner: Array[StringName] = []
var _loading_id: StringName = &""
# 生成期快速路径状态：_generating_on 时 edit/fill 直写 _generating 列
var _generating: Vector2i = Vector2i.ZERO
var _generating_on: bool = false
# 生成期邻列写拒绝的 push_warning 去重（每列一次）
var _gen_warned: Dictionary = {}
# W1-06：调度器 / 流式器（McGame._ensure_scheduler 注入）、列渲染挂载点、ready_at 等待表
var _scheduler = null
var _streamer = null
var _chunk_root: Node3D = null
var _ready_waiters: Dictionary = {}
# W2-07：Web 专属 JS 批量桥（internal/mesh_gen_bridge；桌面 / bridge_mode=off 恒 null）
var _bridge = null
# W2-04：邻居更新队列 + edit 结算队列（下一 tick 发事件）+ 掉落初速 rng（seed 派生）
var _block_updates = null
var _pending_edits: Array[Dictionary] = []
var _rng: RandomNumberGenerator = null
# 票 W3-03：容器登记（键 Vector3i → McInventory）；列卸载不丢，世界 _begin/_end 清空
var _containers: Dictionary = {}
# 票 W5-01：Vector2i → 本区块待重算天光的局部 (lx, lz) 集合（light job 读并清；_begin/_end 清空）
var _light_cols: Dictionary = {}
# W5 审查 §3（edit 短路）：Vector2i → true = 本区块待跑 block_apply（编辑改了发光才登记；light job 读并清）
var _light_block: Dictionary = {}
# 票 W5-02：当前已写入材质的天光系数（只在值变时写 shader，_begin 初始化一次）
var _sky_factor: float = 1.0
# 票 W6-03 契约 5：引擎持有 WorldEnvironment（_chunk_root 同级）+ 当前水下态；票 G-02：环境实例 + 视距 + 天空色缓存
var _env: WorldEnvironment = null
var _underwater: bool = false
# 票 G-02 契约 ①：白天 / 水下两份环境实例（_ensure_env 按需建一次、跨世界复用）
var _env_day: Environment = null
var _env_under: Environment = null
# 票 G-02 契约 ③ / ④：当前视距半径 R（stream_around 入口同步；0 = 未定）+ 上次写入的天空色
var _view_radius: int = 0
var _sky_color: Color = Color.TRANSPARENT
var _far_cam: Camera3D = null  # 已写 far 的相机（身份缓存；换相机 / R 变化后置 null 重写）
# stage 名 → 排序权重（terrain 0 … structure 4）
const _STAGE_RANK: Dictionary = {
	&"terrain": 0,
	&"carve": 1,
	&"surface": 2,
	&"decorate": 3,
	&"structure": 4,
}


func _ready() -> void:
	# W2-04：tick 序 = 计划刻（clock._run_due）→ 邻居更新队列 → edit 结算（事件 + 入邻队）
	_block_updates = _BlockUpdates.new(self)
	Mc.clock.tick.connect(_on_tick)
	_ensure_atlas()
	# W2-07：deferred 安装 Web JS 批量桥（等 main.gd 的 ?bridge= 写完 ProjectSettings）
	_install_bridge.call_deferred()


# 票 R2-02：材质 atlas 缝缺省 → 程序化占位图集（包 _setup 可经 block_material.set_shader_parameter(&"atlas") 覆盖，
# 卸包置回 null 即回落本缺省）
func _ensure_atlas() -> void:
	var v: Variant = _block_material.get_shader_parameter(&"atlas")
	if v is Texture2D:
		return
	_block_material.set_shader_parameter(&"atlas", _PlaceholderAtlas.make())


# 未加载 / 越界 → AIR 共享实例
func get_block(pos: Vector3i) -> McBlockState:
	if not _WorldTopology.in_world(pos.y):
		return _Section._AIR
	var c: Vector2i = _WorldTopology.chunk_of(pos)
	if not _columns.has(c):
		return _Section._AIR
	var col = _columns[c]
	var in_c := _WorldTopology.in_chunk(pos)
	return col.get_block(Vector3i(in_c.x, pos.y, in_c.z))


# 唯一写入口（票 W2-04 契约 1 完整结算）：in_world 且列 ≥ GENERATED → can_edit 钩子 →
# 立即写格（get_block 立刻可见；非 generation → modified）→ 标脏 + LANE_EDIT →
# 非 generation 入结算队列（下一 tick 发 block_edited / block_broken + 6 邻入队）。
# 生成期走快速路径（直写本列区段，无钩子/事件/队列；邻列拒绝）
func edit(pos: Vector3i, block: McBlockState, cause: StringName = &"pack") -> bool:
	if not _WorldTopology.in_world(pos.y):
		return false
	var c: Vector2i = _WorldTopology.chunk_of(pos)
	if _generating_on:
		if c != _generating:
			_warn_gen_neighbor(c)
			return false
		_columns[c].set_block(_WorldTopology.in_chunk(pos), block)
		_NavCache.invalidate_cell(pos)  # 票 R2-12 甲②：寻路按格缓存由世界统一通知作废（任何 cause）
		return true
	if not _columns.has(c):
		return false
	var col = _columns[c]
	if col.state < _Column._GENERATED:
		return false
	var old := get_block(pos)
	# can_edit 钩子（API §3.11，W5 审查 R2 修正）：(kind, pos, state, player)——state 在 player_place 时为将放置的**新状态**
	# （§4.4"禁放 TNT"示例据此判新方块），其余 kind 为被替换的旧状态；player = Mc.game.player（无世界时 null）
	var cb := Mc.hooks.get_hook(&"can_edit")
	if cb.is_valid() and not bool(cb.call(cause, pos, block if cause == &"player_place" else old,
			Mc.game.player if Mc.game != null else null)):
		return false
	col.set_block(_WorldTopology.in_chunk(pos), block)
	_NavCache.invalidate_cell(pos)  # 票 R2-12 甲②：寻路按格缓存由世界统一通知作废（任何 cause，含 generation——它不发 block_edited）
	if cause != &"generation":
		col.modified = true
		col.save_dirty = true  # 票 W1-07：autosave 只重写脏列
		_mark_dirty_and_queue(c, pos, old, block)
		var entry := {"pos": pos, "old": old, "new": block, "cause": cause}
		# 票 W4-05 契约 1：player_break 记当时手持栈对象的引用（不复制），结算期耐久判同对象
		if cause == &"player_break":
			var player = Mc.game.player if Mc.game != null else null
			if player != null and player.inventory != null:
				entry["tool"] = player.inventory.get_slot(player.selected_slot)
		_pending_edits.append(entry)
	return true


# 每 tick：邻居更新队列（PP）→ edit 结算（快照清空后发事件，handler 内再 edit 只入下一 tick 队列，T6 安全）
# 结算顺序锁死（票 W4-05 提示）：block_edited → 掉落 / 经验 → 耐久 → block_broken → 容器掉落 → 邻居入队
func _on_tick(_n: int) -> void:
	if _generating_on:
		return
	# 票 W5-02 契约 3：天光系数入场——每刻取值，只在值变时写 block_material（headless 可写）
	var f: float = Mc.clock.sky_light_factor()
	if not is_equal_approx(f, _sky_factor):
		_sky_factor = f
		_block_material.set_shader_parameter(&"sky_factor", f)
	# 票 G-02 契约 ②：天空色 = night.lerp(day, 昼夜相位)，与 sky_factor 同处、仅值变时写
	_update_sky_color(f)
	_apply_camera_far()  # 票 G-02：开局相机晚于 R 到达 → 每刻比对身份补写 far
	_update_underwater_visual()  # 票 W6-03 契约 5：只在变化时切一次
	_block_updates.process_tick()
	_flush_edits()


# 票 G-02 契约 ②：昼夜相位 t = (f − 夜底) / (1 − 夜底)。夜底 = rule daylight_curve 的最小因子（原版夜间天光 4/15 ≈ 0.267，
# f 到不了 0——不归一化则午夜天空永远到不了夜色）；零包曲线空 → 夜底 0、f 恒 1 → 恒白天。不改 sky_light_factor 曲线本身
func _day_phase(f: float) -> float:
	var curve_v: Variant = _Rule.value(&"daylight_curve")
	var floor_f: float = 1.0  # 曲线最小因子（原版夜间 4/15；初值 1 = 白天上限）
	if curve_v is Array:
		for pt: Variant in curve_v:
			if pt is Array and pt.size() >= 2:
				floor_f = minf(floor_f, float(pt[1]))
	var span: float = 1.0 - floor_f
	if span <= 0:
		return 0
	return clampf((f - floor_f) / span, 0, 1)


# rule 色值 → Color：RGBA 0–255 数组（原版 jar 色值同写法，VanillaPack rules.json）或已归一的 Color
func _rule_color(name: StringName) -> Color:
	var v: Variant = _Rule.value(name)
	if v is Color:
		return v
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v
		var alpha: int = int(a[3]) if a.size() >= 4 else 255  # t3:allow 255 = 不透明（RGBA 分量上限，结构缺省）
		return Color8(int(a[0]), int(a[1]), int(a[2]), alpha)
	return Color(0, 0, 0, 1)


# 票 G-02 契约 ② / ③：白天实例的背景色与雾色每刻同步（水下实例不受昼夜影响）；force = 无视缓存强写（_begin / 换回白天态）
func _update_sky_color(f: float, force: bool = false) -> void:
	if _env_day == null:
		return
	var t: float = _day_phase(f)
	var c: Color = _rule_color(&"sky_night_color").lerp(_rule_color(&"sky_day_color"), t)
	if force or not c.is_equal_approx(_sky_color):
		_sky_color = c
		_env_day.background_color = c
		_env_day.fog_light_color = c


# 水下视觉轮询（票 W6-03 契约 5）：读 Mc.game.player 的 _head_in_water 字段（T8 棘轮：
# world→player 不走 Mc.<facade>._ seam；比对缓存只在变化时换 environment 一次）
func _update_underwater_visual() -> void:
	if _env == null:
		return
	var b := false
	if Mc.game != null and Mc.game.player != null:
		b = bool(Mc.game.player.get("_head_in_water"))
	if b == _underwater:
		return
	_underwater = b
	_env.environment = _env_under if b else _env_day


# 票 G-02 契约 ① / ③：环境实例按需建一次（白天实例挂距离雾——桌面实测 gl_compatibility 下区块自定义 unshaded 着色器、
# 实体 StandardMaterial3D 同吃这套雾；水下实例保持模板的指数雾原样，不随昼夜 / 视距变）。
# 票 R3-03 C4（B+）：WorldEnvironment 优先取场景子节点 mc_world_env.tscn（有形态 → 场景），缺则 new()；
# 两路都把 environment 换成白天**实例**（场景里的 ExtResource 是共享模板，不可直接改写）
func _ensure_env() -> void:
	if _env_day == null:
		_env_day = _EnvDay.duplicate()
		_env_under = _EnvUnder.duplicate()
		var e: Environment = _env_day
		e.fog_enabled = true
		e.fog_mode = Environment.FOG_MODE_DEPTH
		e.fog_depth_curve = 1.0  # t3:allow 1.0 = 线性深度雾曲线（结构缺省，票 G-02 契约 ③）
		e.fog_density = 1.0  # t3:allow 1.0 = 满浓度（结构缺省，票 G-02 契约 ③）
		e.fog_sky_affect = 1.0  # t3:allow 1.0 = 雾全量作用于天空（结构缺省，票 G-02 契约 ③）
		e.fog_aerial_perspective = 0
		e.fog_sun_scatter = 0
		_sky_color = Color.TRANSPARENT  # 强制首写
		_sync_view_range(_view_radius)
	if _env == null:
		_env = get_node_or_null(^"WorldEnv") as WorldEnvironment
		if _env == null:
			_env = WorldEnvironment.new()
			_env.name = "WorldEnv"
			add_child(_env)
	_env.environment = _env_day


# 票 G-02 契约 ③ / ④：视距半径 R 到达世界的唯一入口（stream_around 调；不新增公开成员）。R ≤ 0 = 未定，不动既有雾程。
# 同步三处：白天实例雾程（终点 = (R + 0.5) × 16、起点 = 终点 − 24）→ 已建区段节点 visibility_range_end = (R + 1) × 16 →
# 玩家相机 far = (R + 2) × 16。R 变化是低频操作（开局 / 设置页改视距），遍历 _chunk_root 可接受
func _sync_view_range(radius: int) -> void:
	if radius <= 0:
		return
	_view_radius = radius
	var cs: float = float(_WorldTopology._SECTION)
	var vr: float = float(radius + 1) * cs  # t3:allow 1 区块 = 可见距离终点比雾终点远一格（结构缺省，票 G-02 契约 ④）
	if _env_day != null:
		var fog_end: float = (float(radius) + _FOG_END_BLOCKS) * cs
		_env_day.fog_depth_end = fog_end
		_env_day.fog_depth_begin = fog_end - _FOG_LENGTH_BLOCKS * cs
	if _chunk_root != null:
		for view in _chunk_root.get_children():
			if not (view is Node3D):
				continue
			for mi: Node in view.get_children():
				if mi is MeshInstance3D:
					(mi as MeshInstance3D).visibility_range_end = vr
	# 玩家相机远裁剪面：取本节点所在视口的当前相机（玩家相机 current = true；T8 口径：不读玩家私有成员）。
	# 开局时 stream_around 先于玩家生成 → 相机可能尚未入树，_on_tick 每刻比对相机身份补写一次
	_far_cam = null
	_apply_camera_far(radius)


# 相机身份缓存：换相机 / R 变化后才写 far；相机不存在时每刻重查（get_camera_3d 为 O(1)）；R 尚未到达世界（≤ 0）不写
func _apply_camera_far(radius: int = -1) -> void:
	if not is_inside_tree():
		return
	var r: int = _view_radius if radius < 0 else radius
	if r <= 0:
		return
	var cam: Camera3D = get_viewport().get_camera_3d()
	if cam == null or cam == _far_cam:
		return
	_far_cam = cam
	cam.far = float(r + _CAM_FAR_BLOCKS) * float(_WorldTopology._SECTION)


func _flush_edits() -> void:
	if _pending_edits.is_empty():
		return
	var snapshot := _pending_edits
	_pending_edits = []
	for e in snapshot:
		Mc.events.emit(&"block_edited", [e.pos, e.old, e.new, e.cause])
		var tool: McStack = e.get("tool", null)
		if e.cause == &"player_break" or e.cause == &"entity" or e.cause == &"explosion":
			if tool == null:
				tool = McStack.new()  # entity / explosion（附着破坏 / 爆炸）恒空栈
			var drops: Array = _BreakSettlement.settle(self, e.pos, e.old, tool, e.cause)
			if e.cause == &"player_break":
				var player = Mc.game.player if Mc.game != null else null
				if player != null:
					_BreakSettlement.apply_durability(player, tool, drops)
				Mc.events.emit(&"block_broken", [e.pos, e.old, player])
		# 票 W3-03 契约 1：旧容器 → 新非容器（或 def 缺失）→ 内容掉落 + 删登记（结算期，下一 tick 可见）
		if _is_container(e.old) and not _is_container(e.new):
			_container_dropped(e.pos)
		_block_updates.enqueue_neighbors(e.pos)


func _ensure_rng() -> void:
	if _rng == null:
		_rng = RandomNumberGenerator.new()
		_rng.seed = _seed


# 矩形逐格 edit，返回成功格数；生成期快速路径：同状态每区段一次 index_of、邻列格不计数
func fill(origin: Vector3i, size: Vector3i, block: McBlockState) -> int:
	if _generating_on:
		return _fill_gen(origin, size, block)
	var n: int = 0
	for x in range(size.x):
		for y in range(size.y):
			for z in range(size.z):
				if edit(Vector3i(origin.x + x, origin.y + y, origin.z + z), block):
					n += 1
	return n


# 生成期 fill：只落本列的格计数并直写；同状态每区段一次调色板查找
# 票 R2-03：内层按 y 展开成 rel = wy − MIN_Y、sy / ly 位移、区段对象跨格缓存（原每格 4 次函数调用 + Dictionary 查表，
# 占 gen job 24 ms 的大头；口径与 WorldTopology.section_of / in_section 逐位相同）
func _fill_gen(origin: Vector3i, size: Vector3i, block: McBlockState) -> int:
	var col = _columns.get(_generating)
	if col == null:
		return 0
	var n: int = 0
	var y0: int = origin.y - _WorldTopology._MIN_Y
	var cur_sy: int = -1
	var sec = null
	var idx: int = 0
	for x in range(size.x):
		var wx: int = origin.x + x
		var lx: int = wx & 15
		for z in range(size.z):
			var wz: int = origin.z + z
			if Vector2i(wx >> 4, wz >> 4) != _generating:
				continue
			var base_i: int = lx + 16 * (wz & 15)
			for y in range(size.y):
				var rel: int = y0 + y
				if rel < 0 or rel >= _WorldTopology._WORLD_H:
					continue
				var sy: int = rel >> 4
				if sy != cur_sy:
					cur_sy = sy
					sec = col.ensure_section(sy)
					idx = sec.index_of(block)
				sec.ids[base_i + 16 * 16 * (rel & 15)] = idx
				n += 1
	return n


# 生成期写邻列拒绝的告警（每列只一次）
func _warn_gen_neighbor(c: Vector2i) -> void:
	if _gen_warned.has(c):
		return
	_gen_warned[c] = true
	push_warning("McWorld：生成期写拒绝（目标列 %s 非生成列）" % c)


# 容器方块（票 W3-03 契约 1）：未加载 / 空气 / inventory_size ≤ 0 → null；
# 首次访问建 McInventory.new(inventory_size) 登记；再访同对象
func get_container(pos: Vector3i) -> McInventory:
	if not is_loaded(_WorldTopology.chunk_of(pos)):
		return null
	var st := get_block(pos)
	if not _is_container(st):
		return null
	if _containers.has(pos):
		return _containers[pos]
	var inv := McInventory.new((st.def() as McBlockDef).inventory_size)
	_containers[pos] = inv
	return inv


# 状态是否为持久容器方块（非空气 + def 注册 + inventory_size > 0）
func _is_container(st) -> bool:
	if st == null or (st as McBlockState).is_air():
		return false
	var d := (st as McBlockState).def()
	return d != null and d.inventory_size > 0


# 容器内容掉落（票 W3-03 契约 1）：逐格非空 spawn mc:item（thrown: false）→ 删登记
func _container_dropped(pos: Vector3i) -> void:
	if _containers.has(pos):
		var inv: McInventory = _containers[pos]
		var center := Vector3(pos) + Vector3(0.5, 0.5, 0.5)
		for i in range(inv.size):
			var s := inv.get_slot(i)
			if s.is_empty():
				continue
			Mc.entities.spawn(&"mc:item", center, {
				"stack": {"item_id": s.item_id, "count": s.count, "data": s.data.duplicate()},
				"thrown": false,
			})
		_containers.erase(pos)


# 存档片段 mc:containers（票 W3-03 契约 2）：{"x,y,z": McInventory._to_array()}
func _containers_save() -> Dictionary:
	var out: Dictionary = {}
	for pos: Vector3i in _containers:
		var inv: McInventory = _containers[pos]
		out["%d,%d,%d" % [pos.x, pos.y, pos.z]] = inv._to_array()
	return out


# 片段重建：未加载列也登记（get_container 对未加载仍回 null）；失败只告警不拖垮世界
func _containers_load(data: Dictionary, _version: int) -> bool:
	_containers.clear()
	for key_v: Variant in data.keys():
		var key := String(key_v)
		var parts := key.split(",")
		if parts.size() != 3:
			push_warning("McWorld：容器片段键坏（%s），跳过" % key)
			continue
		var arr_v: Variant = data[key_v]
		if not (arr_v is Array):
			push_warning("McWorld：容器片段值非数组（%s），跳过" % key)
			continue
		var arr: Array = arr_v
		var inv := McInventory.new(arr.size())
		inv._from_array(arr)
		_containers[Vector3i(int(parts[0]), int(parts[1]), int(parts[2]))] = inv
	return true


func get_block_light(pos: Vector3i) -> int:
	var sec = _section_for_read(pos)
	if sec == null:
		return 0
	var i := _cell_index(pos)
	return sec.block_light[i]


func get_sky_light(pos: Vector3i) -> int:
	if not _WorldTopology.in_world(pos.y):
		return 0
	var col = _columns.get(_WorldTopology.chunk_of(pos))
	if col == null:
		return 0
	# 票 W5-02 契约 3：有效天光 = clampi(roundi(几何值 × 天光系数), 0, 15)
	#（偏差登记：spec §8.3 写 floor，15 × 4/15 双精度下取整得 3，改 round）
	var f: float = Mc.clock.sky_light_factor()
	var sec = col.section_at(_WorldTopology.section_of(pos.y))
	if sec == null:
		# 全空区段：按 heightmap 直灌口径（≥ 地表顶 = 15，与 sky_light.apply 一致）
		var p0 := _WorldTopology.in_chunk(pos)
		var geom := 15 if pos.y >= col.heightmap[p0.x + 16 * p0.z] else 0
		return clampi(roundi(geom * f), 0, 15)
	return clampi(roundi(sec.sky[_cell_index(pos)] * f), 0, 15)


# 区段内格索引（i = x + 16 * (z + 16 * ly)）
func _cell_index(pos: Vector3i) -> int:
	var p := _WorldTopology.in_chunk(pos)
	return p.x + 16 * (p.z + 16 * _WorldTopology.in_section(pos.y))


# 光照读路径：未加载 / 越界 / 区段未建 → null
func _section_for_read(pos: Vector3i):
	if not _WorldTopology.in_world(pos.y):
		return null
	var col = _columns.get(_WorldTopology.chunk_of(pos))
	if col == null:
		return null
	return col.section_at(_WorldTopology.section_of(pos.y))


func fluid_level(pos: Vector3i) -> int:
	# 票 W6-03 契约 4：M1 静态水全为源 → is_fluid 即 8；否则 −1
	var st := get_block(pos)
	if st != null and st.def() != null and st.def().is_fluid:
		return 8
	return -1


# 真 DDA（W2-02）：traverse 结果 → McRayHit（entity 恒 null）
func raycast(from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool = false) -> McRayHit:
	var res := _VolumeDda.traverse(get_block, from, dir, max_dist, hit_fluids)
	var hit := McRayHit.new()
	hit.hit_kind = res.hit_kind
	if res.hit_kind == &"none":
		return hit
	hit.position = res.position
	hit.normal = res.normal
	hit.block_pos = res.block_pos
	hit.block = res.block
	hit.is_fluid = res.is_fluid
	hit.entity = null
	return hit


# 爆炸（票 W8-02 契约 2 / API §3.1 +1 成员 M 17 → 18）：射线衰减 / 抗性 / edit(cause=explosion) /
# 实体伤害 / 击退；实现归 internal/explosion.gd；source = 爆炸源（苦力怕 Swell 传自己，缺省 null）
func explode(center: Vector3, power: float, source: Node = null) -> void:
	_Explosion.explode(self, center, power, source)


func is_loaded(c: Vector2i) -> bool:
	if not _columns.has(c):
		return false
	return _columns[c].state >= _Column._GENERATED


func chunk_of(p: Vector3i) -> Vector2i:
	return _WorldTopology.chunk_of(p)


# 流式：radius_chunks = 加载半径（0 = 停：不再推新 job，已有队列继续）；实际集合计算在 streamer.recenter
func stream_around(pos: Vector3, radius_chunks: int) -> void:
	if radius_chunks == 0 or _streamer == null:
		return
	_sync_view_range(radius_chunks)  # 票 G-02：R 到达世界的唯一入口（雾程 / 可见距离 / 相机 far 同步）
	_streamer.recenter(pos, radius_chunks)


# ready_at(pos)：列 READY → 下一帧 done(true)；否则挂列等待表，chunk_ready 时统一触发
func ready_at(pos: Vector3) -> Signal:
	var shot := _OneShot.new()
	var c := _WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))
	var col = _columns.get(c)
	if col != null and col.state >= _Column._READY:
		_finish_ready.call_deferred(shot)
	else:
		if not _ready_waiters.has(c):
			_ready_waiters[c] = []
		_ready_waiters[c].append(shot)
	return shot.done


func _finish_ready(shot) -> void:
	await get_tree().process_frame
	shot.ok()


# 流式器回调：发 chunk_ready 并触发等待表
func _notify_ready(c: Vector2i) -> void:
	chunk_ready.emit(c.x, c.y)
	if _ready_waiters.has(c):
		var waiters: Array = _ready_waiters[c]
		_ready_waiters.erase(c)
		for w in waiters:
			w.ok()


# 卸载回调：删列 + 等待表放行（fail，防 await 悬挂）
func _drop_column(c: Vector2i) -> void:
	_columns.erase(c)
	_NavCache.invalidate_column(c.x, c.y)  # 票 R2-12 甲②：列卸载 → 寻路缓存作废该列
	if _ready_waiters.has(c):
		var waiters: Array = _ready_waiters[c]
		_ready_waiters.erase(c)
		for w in waiters:
			w.fail()


# 标脏 + 推 LANE_EDIT 重建 job（改格在边界 → 邻列 / 邻区段同推；fill 非生成路径逐格 edit 共用）
func _mark_dirty_and_queue(c: Vector2i, pos: Vector3i, old_st: McBlockState, block: McBlockState) -> void:
	var sy: int = _WorldTopology.section_of(pos.y)
	var col = _columns.get(c)
	if col == null:
		return
	col.dirty |= _Column._DIRTY_MESH
	var sec = col.section_at(sy)
	if sec != null:
		sec.dirty_mesh = true
	_queue_mesh(c, sy)
	var p := _WorldTopology.in_chunk(pos)
	var ly: int = _WorldTopology.in_section(pos.y)
	if ly == 0:
		_dirty_neighbor(c, sy - 1)
	if ly == _WorldTopology._SECTION - 1:
		_dirty_neighbor(c, sy + 1)
	if p.x == 0:
		_dirty_neighbor(Vector2i(c.x - 1, c.y), sy)
	if p.x == _WorldTopology._SECTION - 1:
		_dirty_neighbor(Vector2i(c.x + 1, c.y), sy)
	if p.z == 0:
		_dirty_neighbor(Vector2i(c.x, c.y - 1), sy)
	if p.z == _WorldTopology._SECTION - 1:
		_dirty_neighbor(Vector2i(c.x, c.y + 1), sy)
	# 票 W5-01 契约 4：登记本列待重算 + 推 light job（调度器按键去重 ⇒ 同区块多次 edit 合一 job、列集合累加）
	# W5 审查 §3 短路：light_opacity 新旧相同 ⇒ 不登记天光列；emission 新旧相同 ⇒ 不登记 block_apply、不推邻区块 job
	#（转 torch 朝向 / 放 cross 植物 / 同不透明度换方块不再白算整区块）；两者皆同 ⇒ 不推任何 light job
	if _scheduler == null or _streamer == null:
		return
	var op_changed := _LightEngine.opacity(old_st) != _LightEngine.opacity(block)
	var em_changed := _LightEngine.emission(old_st) != _LightEngine.emission(block)
	if not op_changed and not em_changed:
		return
	if op_changed:
		if not _light_cols.has(c):
			_light_cols[c] = {}
		_light_cols[c][Vector2i(p.x, p.z)] = true
	if em_changed:
		_light_block[c] = true
	_scheduler.push(_FrameScheduler._LANE_EDIT, "light:%d,%d" % [c.x, c.y],
		_streamer._light_job.bind(c.x, c.y))
	if not em_changed:
		return
	# 票 W5-02 契约 2：编辑格距某边 < MAX_LEVEL − 1 → 相邻区块也推方块光 job（无天光列）
	var rad: int = _LightEngine.MAX_LEVEL - 1
	var pushed := {}
	if p.x < rad:
		pushed[Vector2i(c.x - 1, c.y)] = true
	if _WorldTopology._SECTION - 1 - p.x < rad:
		pushed[Vector2i(c.x + 1, c.y)] = true
	if p.y < rad:
		pushed[Vector2i(c.x, c.y - 1)] = true
	if _WorldTopology._SECTION - 1 - p.y < rad:
		pushed[Vector2i(c.x, c.y + 1)] = true
	for nc: Vector2i in pushed.keys():
		_scheduler.push(_FrameScheduler._LANE_EDIT, "light:nc:%d,%d" % [nc.x, nc.y],
			_streamer._block_light_job.bind(nc.x, nc.y))


# 邻列 / 邻区段标脏；已 MESHED 的推重建 job，未网格的留给管线首批
func _dirty_neighbor(nc: Vector2i, nsy: int) -> void:
	var col = _columns.get(nc)
	if col == null or nsy < 0 or nsy >= _Column._SECTION_COUNT:
		return
	var sec = col.section_at(nsy)
	if sec != null:
		sec.dirty_mesh = true
	if col.state >= _Column._MESHED:
		_queue_mesh(nc, nsy)


func _queue_mesh(c: Vector2i, sy: int) -> void:
	if _scheduler == null or _streamer == null:
		return
	var col = _columns.get(c)
	if col == null or col.state < _Column._MESHED:
		return
	var key := "mesh:%d,%d,%d" % [c.x, c.y, sy]
	_scheduler.push(_FrameScheduler._LANE_EDIT, key, _streamer._mesh_job.bind(c.x, c.y, sy))


# 引擎内写入点（getter-only 复位后的内部注入缝：tools / McGame 用；不进公开 API）
func _set_seed(p_seed: int) -> void:
	_seed = p_seed


func _set_spawn_point(p: Vector3) -> void:
	_spawn_point = p


# 世界开始（McGame.start_world / McSave.load 调）：清列、置 seed / 出生点（读档路径由存档 meta 传入；新世界 ZERO 待 _find_spawn）、建 _chunk_root
func _begin(p_seed: int, p_spawn: Vector3 = Vector3.ZERO) -> void:
	_columns.clear()
	_gen_warned.clear()
	_generating_on = false
	_seed = p_seed
	_spawn_point = p_spawn
	_ready_waiters.clear()
	_pending_edits.clear()
	_containers.clear()
	_light_cols.clear()
	_light_block.clear()
	_sky_factor = Mc.clock.sky_light_factor()
	_block_material.set_shader_parameter(&"sky_factor", _sky_factor)
	_ensure_atlas()  # 票 R2-02：包卸载后 atlas 置空 → 回落占位图集（零包 / TrialPack 缺省）
	_block_updates._queue.clear()
	_block_updates._queued.clear()
	_rng = null
	if _chunk_root == null:
		_chunk_root = Node3D.new()
		_chunk_root.name = "ChunkRoot"
		_chunk_root.process_mode = Node.PROCESS_MODE_PAUSABLE
		add_child(_chunk_root)
	for ch in _chunk_root.get_children():
		ch.free()
	# 票 W6-03 契约 5 / 票 G-02 契约 ①：WorldEnvironment 挂 _chunk_root 同级，environment = 白天实例（非共享模板）；
	# 新世界回白天态并按当前包 rule 重算天空色（包可能已换）
	_ensure_env()
	_underwater = false
	_env.environment = _env_day
	_update_sky_color(_sky_factor, true)


# 世界结束（McGame.end_world 调）：清列 + 等待表放行（视图节点由 streamer.teardown 释放）
func _end() -> void:
	_NavCache.invalidate_all()  # 票 R2-12 甲②：世界结束 → 寻路缓存整表作废
	var waiters := _ready_waiters.values()
	_ready_waiters.clear()
	for arr in waiters:
		for w in arr:
			w.fail()
	_columns.clear()
	_gen_warned.clear()
	_generating_on = false
	_spawn_point = Vector3.ZERO
	_pending_edits.clear()
	_containers.clear()
	_light_cols.clear()
	_light_block.clear()
	_block_updates._queue.clear()
	_block_updates._queued.clear()
	_rng = null
	_underwater = false  # 票 W6-03：世界结束回白天态
	if _env != null:
		_env.environment = _env_day


# 生成器注册（票 W4-05 契约 ⑤：包在 _setup 期注册 → 归属当前包；会话外注册归属空 = 不随包回滚）
func register_generator(gen: RefCounted) -> void:
	_generators.append(gen)
	_gen_owner.append(_loading_id)


# ===== McPacks._registries() 协议（票 W4-05：与 blocks / items / recipes 同一 _begin/_end/_rollback）=====

# 容忍重复调用（McPacks._begin_pack 对全部注册表各调一次）
func _begin_pack(id: StringName) -> void:
	_loading_id = id


func _end_pack() -> void:
	_loading_id = &""


# 卸载回滚：摘除本包注册的生成器（保序，末尾向前删避免索引位移）
func _rollback(id: StringName) -> void:
	for i in range(_generators.size() - 1, -1, -1):
		if _gen_owner[i] == id:
			_generators.remove_at(i)
			_gen_owner.remove_at(i)


# 生成单列：建列（LOADING）→ 置 _generating → 按 stage 序 / priority 升序 / 注册序逐个 apply
#（rng.seed = hash([seed, cx, cz, 生成器脚本路径])）→ 重算 heightmap → GENERATED → 清 _generating
# 票 R2-13 ②：可续列生成——yield_cb 有效时，每做完一个自然单元（实现了 apply_step 的生成器的一步 / 一个整体 apply /
# 重算高度图）问它一次，要就让出：返回 _GenTask（调用方经本函数的 task 参数续跑）；做完返回列。
# 不传 yield_cb（测试 / 自定义执行器 / loading 档之外的直接调用）⇒ 一口气跑完，与原先逐字节相同
func _gen_chunk(cx: int, cz: int, yield_cb: Callable = Callable(), task: RefCounted = null) -> RefCounted:
	if task == null:
		var c := Vector2i(cx, cz)
		task = _GenTask.new()
		task.c = c
		task.col = _Column.new(cx, cz)
		task.col.state = _Column._LOADING
		_columns[c] = task.col
		_gen_warned.clear()
	task.yield_cb = yield_cb
	return _gen_run(task)


# 推进一个可续列生成；返回：做完 = 列，让出 = _GenTask，列已被卸出世界 = null。
# _generating_on 只在本函数执行期间为真（让出期间为假：别的列的 edit / fill 照常，不会被生成快速路径误拒）
func _gen_run(task: RefCounted) -> RefCounted:
	var c: Vector2i = task.c
	var col: RefCounted = task.col
	if _columns.get(c) != col:
		return null  # 生成途中列被卸载（recenter）→ 放弃
	var gens: Array = _sorted_generators()
	while true:
		_generating = c
		_generating_on = true
		var finished := true
		var gi: int = task.gi
		if gi < gens.size():
			var gen: RefCounted = gens[gi][0]
			if task.rng == null:
				var rng := RandomNumberGenerator.new()
				var scp: Script = gen.get_script()
				rng.seed = hash([_seed, c.x, c.y, scp.resource_path if scp != null else ""])
				task.rng = rng
			if gen.has_method("apply_step"):
				# 票 R2-13：可选协议——apply_step(c, world, rng, state) 做一个自然单元，真 = 没做完（可在此让出）
				finished = not bool(gen.call("apply_step", c, self, task.rng, task.gstate))
			else:
				gen.apply(c, self, task.rng)
				finished = true
			if finished:
				task.gi = gi + 1
				task.rng = null
				task.gstate = {}
		_generating_on = false
		if finished and task.gi >= gens.size():
			if not task.hm_done:
				task.hm_done = true
				_recompute_heightmap(col)
			else:
				col.state = _Column._GENERATED
				_generating_on = false
				return col
		if task.yield_cb.is_valid() and bool(task.yield_cb.call()):
			_generating_on = false
			return task
	return null  # 不可达（循环内必返回）


# 票 R2-13：可续列生成的状态（不进公开 API；streamer 经 _gen_chunk 的 task 参数续跑）
class _GenTask extends RefCounted:
	var c: Vector2i = Vector2i.ZERO
	var col: RefCounted = null
	var gi: int = 0  # 当前生成器下标
	var rng: RandomNumberGenerator = null  # 当前生成器的 rng（seed = hash([seed, cx, cz, 脚本路径])）
	var gstate: Dictionary = {}  # 当前生成器自有状态（apply_step 用）
	var hm_done: bool = false
	var yield_cb: Callable = Callable()

	func is_gen_task() -> bool:
		return true


# stage 序 → priority 升序 → 注册序（sort_custom 非稳定，注册序作末键）
func _sorted_generators() -> Array:
	var order: Array = []
	for i in range(_generators.size()):
		order.append([_generators[i], i])
	order.sort_custom(func(a, b) -> bool:
		var ga: RefCounted = a[0]
		var gb: RefCounted = b[0]
		var ra: int = _stage_rank(ga)
		var rb: int = _stage_rank(gb)
		if ra != rb:
			return ra < rb
		var pa: int = ga.priority
		var pb: int = gb.priority
		if pa != pb:
			return pa < pb
		return a[1] < b[1])
	return order


func _stage_rank(gen: RefCounted) -> int:
	var st: Variant = gen.get("stage")
	if _STAGE_RANK.has(st):
		return _STAGE_RANK[st]
	return _STAGE_RANK.size()


# 每列最高非空格 y + 1（自顶向下扫区段，全空 = 0）
func _recompute_heightmap(col: RefCounted) -> void:
	for x in range(_WorldTopology._SECTION):
		for z in range(_WorldTopology._SECTION):
			var top: int = -1
			for sy in range(_Column._SECTION_COUNT - 1, -1, -1):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				var found := false
				for ly in range(_WorldTopology._SECTION - 1, -1, -1):
					var i: int = x + _WorldTopology._SECTION * (z + _WorldTopology._SECTION * ly)
					if sec.ids[i] != 0:
						top = sy * _WorldTopology._SECTION + ly + _WorldTopology._MIN_Y
						found = true
						break
				if found:
					break
			col.heightmap[x + _WorldTopology._SECTION * z] = top + 1


# 供 W1-05/06 管线使用：登记 GENERATED 列（不进公开 API）
func _put_column(c: Vector2i, col) -> void:
	_columns[c] = col


# W2-07：桥安装（deferred —— main.gd 先从 ?bridge=on|off 写 ProjectSettings，再落到这里读）
func _install_bridge() -> void:
	if _bridge != null:
		return
	var mode: String = str(ProjectSettings.get_setting("mc/world/bridge_mode", "auto"))
	if mode == "off":
		return
	if not OS.has_feature("web") and mode != "on":
		return  # 桌面缺省不装（bridge_mode=on 仅基准 / 测试用，enabled 恒 false）
	var _Bridge := preload("res://mc_engine/internal/mesh_gen_bridge.gd")
	_bridge = _Bridge.new()
	_bridge.name = "MeshGenBridge"
	add_child(_bridge)
	_bridge.setup(self)


func _column_at(c: Vector2i):
	return _columns.get(c)
