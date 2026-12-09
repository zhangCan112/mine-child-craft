## streamer.gd — internal
## 职责：流式加载/卸载 + 脏区块重建队列（票 W1-06）：gen → 天光 → 网格 → 碰撞 → 挂树，按帧预算切片（票 R2-03：进网格前光照独立 light job，不在 gen job 内）；票 R2-10：列新生成时带地形生成动物群（_gen_commit generated 分支，调 internal/spawn_engine.on_column_generated）；票 R2-13：gen / 提交里的 sky_apply / 横向天光改为可续 job（到切片预算在自然边界让出，loading 档不切）
## interface: attach(world, scheduler) · recenter(pos, radius) · _do_gen / _mesh_job / _light_job / _prelight_job / _block_light_job / _do_unload / teardown · _views / _ready_frames
## 依赖: Mc.world（列数据/生成器）、internal/{frame_scheduler,light_engine,chunk_view,chunk_mesher,chunk_column,world_topology}
## 可测性: headless GUT tests/unit/test_streaming.gd（白盒读 _views / _ready_frames / stats；票 R2-13 可续生成等价例）
## 禁止事项: 本文件外不读 Time.get_ticks_usec；不在 job 中途打断（打断点只在本文件 / 被调引擎函数的自然边界，经 should_yield）；不用 call_deferred 绕调度器
extends Node

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")
const LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")  # 票 R2-13：可续 job 问切片预算

var _world = null  # McWorld（attach 注入；服务间只经 Mc.xxx / 注入引用）
var _sched = null  # frame_scheduler
var _center := Vector2i.ZERO
var _has_center: bool = false
var _radius: int = 0
# Vector2i → ChunkView（列节点：gen 完成即创建，网格按区段逐个挂上）
var _views: Dictionary = {}
# Vector2i → gen 完成帧号（chunk_ready 时算帧差，验收 ③ 白盒计数器）
var _gen_frame: Dictionary = {}
# Vector2i → gen 到 chunk_ready 的帧数
var _ready_frames: Dictionary = {}
# R-02：Vector2i → 待网格区段集合（{sy: true}）——集合只由 _push_mesh_jobs 写、
# _mesh_commit 只 erase；edit 重建路径不增不减，杜绝裸计数被提前归零
var _pending_secs: Dictionary = {}
# 票 W5-01：light job 重推哨（每列一次；第二次前置仍不满足 → 放弃，_push_mesh_jobs 兜底）
var _light_retried: Dictionary = {}
# 票 W5-02：邻区块方块光 job 重推哨（同上口径，键空间独立防与 _light_retried 互踩）
var _nlit_retried: Dictionary = {}
# 替换执行器接缝（W2-07 预留）：request 产纯整数输入 → executor 可整体接管 gen/mesh；
# 返回 null → 落回缺省 GDScript 执行器（W1-05 生成器 / W1-01 网格器）；commit 写回并标脏
var _executor: Callable = Callable()
# 票 W1-07 契约 3：save 协程读列期间冻结（_process 不推新 unload job，recenter 不重算集合）
var frozen: bool = false

# W2-07：执行器"已接管"哨兵（桥批量 exec 返回；gen/mesh 路径据此跳过缺省执行与 commit）
const HANDLED := "__mc_bridge_handled__"


func attach(world, scheduler) -> void:
	_world = world
	_sched = scheduler


# 注入替换执行器（Web 批量 JS 桥等）；缺省不注入 = 现有 GDScript 路径
func set_executor(cb: Callable) -> void:
	_executor = cb


# 返回 null 时由调用方落回缺省执行器；W2-07：Mc.world._bridge（Web 批量桥）优先
func _run_executor(kind: String, req: Dictionary):
	var bridge = _world._bridge
	if bridge != null and bridge.enabled:
		return bridge.exec(kind, req)
	if _executor.is_valid():
		return _executor.call(kind, req)
	return null


func teardown() -> void:
	for c in _views.values():
		if is_instance_valid(c):
			c.free()
	_views.clear()
	_gen_frame.clear()
	_ready_frames.clear()
	_pending_secs.clear()
	_light_retried.clear()
	_nlit_retried.clear()
	_has_center = false


# 跨区块才重算集合：数据环 0..R+1 由近到远推 gen job（近者先 = 队列序即切比雪夫排序键）
func recenter(pos: Vector3, radius: int) -> void:
	_radius = radius
	_center = WorldTopology.chunk_of(WorldTopology.floor_pos(pos))
	_has_center = true
	for r in range(radius + 2):
		for cell in _ring(r):
			var a: Vector2i = _center + cell
			if not _world.is_loaded(a):
				var key := "gen:%d,%d" % [a.x, a.y]
				# 票 R2-06b：pri = 环距 r（= 列到中心的切比雪夫距离）→ 近处先出；prelight / mesh 在 _push_mesh_jobs 带同一 pri
				_sched.push(_sched._LANE_STREAM, key, _do_gen.bind(a.x, a.y), r)


# 每帧卸载清扫：切比雪夫 > R+2 的已加载列推 unload job（每帧 ≤ 4 个）
func _process(_delta: float) -> void:
	# W1-07：save 期间冻结流式 tick（不推 unload / 不重算集合；已有队列由调度器继续）
	if frozen:
		return
	if not _has_center or _sched == null:
		return
	var lim: int = _radius + 2
	var pushed: int = 0
	for c: Vector2i in _world._columns.keys():
		if pushed >= 4:
			break
		if maxi(absi(c.x - _center.x), absi(c.y - _center.y)) > lim:
			var key := "unload:%d,%d" % [c.x, c.y]
			# EDIT 车道（前插）：卸载便宜且必须跟上 gen 的节奏，否则滞回失守
			_sched.push(_sched._LANE_EDIT, key, _do_unload.bind(c.x, c.y))
			pushed += 1


# 环 r 上的全部区块坐标（max(|dx|,|dz|) == r），近到远
func _ring(r: int) -> Array:
	var out: Array = []
	if r == 0:
		out.append(Vector2i.ZERO)
		return out
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			if maxi(absi(dx), absi(dz)) == r:
				out.append(Vector2i(dx, dz))
	return out


# gen job：request（纯整数输入）→ 执行（缺省 = _gen_chunk）→ commit（天光/LIT/建列节点/后向依赖）
# 票 R2-13 ②：缺省路径是可续 job——列生成按自然单元让出（_gen_chunk 传 _slice_yield）、提交里的 sky_apply 按区段让出；
# loading 档 / 不在调度器 _process 内时 should_yield 恒假 ⇒ 一口气跑完（返回 null），与旧行为相同
func _do_gen(cx: int, cz: int) -> Variant:
	var c := Vector2i(cx, cz)
	if _world._columns.has(c):
		# 票 W1-07 契约 2：load 的列以 LOADING 入表 → recenter 视为未加载推 gen job，
		# 到这里不重生成，只走 commit 推进状态机（天光 → LIT → 视图 → 推 mesh）
		var loaded = _world._column_at(c)
		if loaded != null and loaded.state == Column._LOADING:
			_gen_commit(c, loaded, false)  # 读档入表列：不生成动物群（存档里已有实体）
		return null
	var req := _gen_request(cx, cz)
	var col = _run_executor("gen", req)
	if col == HANDLED:
		# W2-07 桥已接管（列此刻只是空 LOADING，天光 / mesh 推进稍后由桥自行调 _gen_commit 完成）。
		# 票 R2-10 ②：桥不读档恢复 ⇒ 其 commit 一律是列新生成，走 _gen_commit 缺省 generated = true 带动物群
		return null
	if col == null:
		# 票 W1-07 验收 ③：槽内有该列存档（卸载落盘的 modified 列）→ 恢复而非重生成
		if Mc.get("save") != null:
			col = Mc.save._restore_column(cx, cz)
			if col != null:
				_world._put_column(c, col)  # _gen_chunk 的入表步骤由这里补（restore 不走 _gen_chunk）
				# 票 R2-10 ②：读档恢复列与 LOADING 入表同一 generated = false 分支（动物已在实体存档片段）
				_gen_commit(c, col, false)
				return null
		return _settle(_gen_resume(_world._gen_chunk(cx, cz, _slice_yield)))
	_gen_commit(c, col)  # 自定义执行器交回的列：按生成器新生成，一次性提交
	return null


# 可续 job 的收尾：由调度器执行（正在 _process 内）→ 原样交回续段；被外部直接调用（测试 / 探针 / loading 之外的
# 同步路径）→ 当场把续段跑完（此时 should_yield 恒假，不会让出），行为与可续化之前相同
func _settle(cont: Variant) -> Variant:
	while cont is Callable and not _FrameScheduler.is_running():
		cont = (cont as Callable).call()
	return cont


# 列生成的续段：任务 = 续跑一个单元（没让出就继续到完）；返回列 = 生成完 → 接可续提交；null = 列已被卸载
func _gen_resume(res: RefCounted) -> Variant:
	if res == null:
		return null
	if res.has_method("is_gen_task"):
		res = _world._gen_chunk(res.c.x, res.c.y, _slice_yield, res)
		if res == null:
			return null
		if res.has_method("is_gen_task"):
			return _gen_resume.bind(res)
	var c := Vector2i(res.cx, res.cz)
	return _commit_step.bind(c, res, LightEngine.sky_apply_new(res))


# 让出判定（McWorld._gen_chunk 的回调）：只在调度器 _process 内、走动档为真
func _slice_yield() -> bool:
	return _FrameScheduler.should_yield()


# 票 R2-13 ②：可续提交——sky_apply 按区段推进，到切片预算让出；做完接 _gen_commit_after_sky（生成动物群等）
func _commit_step(c: Vector2i, col, st) -> Variant:
	if _world._column_at(c) != col:
		return null  # 提交途中列被卸载 → 放弃（recenter 会重推）
	if LightEngine.sky_apply_step(st, true):
		return _commit_step.bind(c, col, st)
	_gen_commit_after_sky(c, col)
	return null


# gen request：seed / 坐标 / 生成器路径序（纯数据，无场景引用）
func _gen_request(cx: int, cz: int) -> Dictionary:
	var gens: Array = []
	for e in _world._sorted_generators():
		var scp: Script = e[0].get_script()
		gens.append(scp.resource_path if scp != null else "")
	return {"seed": _world.seed, "cx": cx, "cz": cz, "gens": gens}


# gen commit：写回列并推进状态机（天光 → LIT → 列节点 → 后向依赖推 mesh）
# generated（票 R2-10 ②）：缺省 true = 本列按生成器新生成 → 天光后带地形生成动物群。缺省取真是因为批量桥
#（mesh_gen_bridge）的三处 commit 都是新生成列且不传参；读档恢复 / LOADING 入表两条路径由本文件显式传 false
func _gen_commit(c: Vector2i, col, generated := true) -> void:
	LightEngine.sky_apply(col)
	_gen_commit_after_sky(c, col, generated)


# gen commit 的后半（天光已算完）：生成动物群 → LIT → 列节点 → 后向依赖推 mesh
func _gen_commit_after_sky(c: Vector2i, col, generated := true) -> void:
	if generated:
		# 列已在表且 GENERATED（spawn 要求列已加载）；rng 缺省 = 世界种子 × 列坐标派生（同 seed 同分布）
		_SpawnEngine.on_column_generated(_world, col, c)
	col.state = Column._LIT
	var root = _world._chunk_root
	if root != null:
		var view := ChunkView.new()
		view.setup(c.x, c.y, _radius)  # 票 G-02：视距半径显式传入（区段可见距离）
		root.add_child(view)
		_views[c] = view
	_gen_frame[c] = _sched.stats.frames
	# 后向依赖只此一处：本列或已 LIT 邻列，若 4 水平邻列均 GENERATED → 推其全部非空区段 mesh
	for cand: Vector2i in [c, c + Vector2i(1, 0), c + Vector2i(-1, 0), c + Vector2i(0, 1), c + Vector2i(0, -1)]:
		_push_mesh_jobs(cand)


# 网格前置：本列 ≥ LIT 且 4 水平邻列 ≥ GENERATED；对非空区段推 mesh job，记待网格计数
func _push_mesh_jobs(c: Vector2i) -> void:
	var col = _world._column_at(c)
	if col == null or col.state < Column._LIT or col.state >= Column._MESHED:
		return
	if not _neighbors_generated(c):
		return
	# 票 R2-06b：本列的调度优先级 = 到重定中心的切比雪夫距离（与 recenter 推 gen 时的环距 r 同值）；
	# 无中心（理论上不会走到这里）= 0 = 最高优先级。重定中心后已在队的旧 pri 不重算（接受）
	var pri: int = maxi(absi(c.x - _center.x), absi(c.y - _center.y)) if _has_center else 0
	# 票 W5-02 契约 2：列首次进网格前整区块方块光重算一次（覆盖存档恢复列；mesh job 随后读新值）
	if not col.block_lit_done:
		# 票 R2-03 gen 切片：横向天光 + 方块光剥离成独立 light job（原在 gen job 内同步跑，单 job 70+ ms）；
		# 哨兵先置 = 调度器去重外的二次保险；job 完成后回到这里推 mesh
		col.block_lit_done = true
		_sched.push(_sched._LANE_STREAM, "light:pre:%d,%d" % [c.x, c.y], _prelight_job.bind(c.x, c.y), pri)
		return
	var sys: Array = []
	for sy in range(Column._SECTION_COUNT):
		if col.section_at(sy) != null:
			sys.append(sy)
	# R-02：待网格区段记集合（非裸计数）；空列直接 READY
	var pend: Dictionary = {}
	for sy: int in sys:
		pend[sy] = true
	_pending_secs[c] = pend
	if pend.is_empty():
		_pending_secs.erase(c)
		col.state = Column._READY
		_notify_ready(c, col)
		return
	for sy: int in sys:
		var key := "mesh:%d,%d,%d" % [c.x, c.y, sy]
		_sched.push(_sched._LANE_STREAM, key, _mesh_job.bind(c.x, c.y, sy), pri)


func _neighbors_generated(c: Vector2i) -> bool:
	for d: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		if not _world.is_loaded(c + d):
			return false
	return true


# 票 R2-03：进网格前光照 job（LANE_STREAM，键 light:pre:cx,cz）——R2-02 横向天光一次（檐下 / 水边坡不再全黑；
# 4 邻列已 GENERATED，对角缺列跳过）+ W5-02 整列方块光；完成后回到 _push_mesh_jobs 推 mesh。
# 列被卸载 → 直接结束（recenter 会重推 gen）。
# 票 R2-13 ②：横向天光改为可续 job——每段推进一步 sky_spread_step，到切片预算返回下一段（保 key / pri），
# 没让出时与原先一样一口气跑完再接方块光与推网格
func _prelight_job(cx: int, cz: int) -> Variant:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null or col.state < Column._LIT:
		return null
	return _settle(_prelight_step(LightEngine.sky_spread_new(_world, c)))


func _prelight_step(st) -> Variant:
	if LightEngine.sky_spread_step(_world, st, true):
		return _prelight_step.bind(st)
	LightEngine.block_apply(_world, st.c)
	_push_mesh_jobs(st.c)
	return null


# mesh job：request（纯整数输入：ids/光照/调色板表/border）→ 执行（缺省 = chunk_mesher.build）→ commit
func _mesh_job(cx: int, cz: int, sy: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		_pending_secs.erase(c)
		return
	if col.state < Column._LIT or not _neighbors_generated(c):
		# 邻列缺失早退：回退 LIT 让 recenter / 后续 gen commit 可重推（集合原样保留，
		# 重推时整体重建——不计数递减，杜绝滞留 MESHED 永不 READY）
		if _pending_secs.has(c):
			col.state = Column._LIT
		return
	var res = null
	if col.section_at(sy) != null:
		var req: Dictionary = _mesh_request(c, sy)
		res = _run_executor("mesh", req)
		if res == HANDLED:
			return  # W2-07 桥已内部 commit
		if res == null:
			# 票 R2-08：群系着色 / 水面动画参数透传（tint_face / tint_colors / fluid；缺省空 = 旧口径）
			var mopts: Dictionary = {"atlas_grid": req["atlas_grid"]}
			for k: Variant in [&"tint_face", &"fluid", &"fluid_border"]:
				if req.has(k):
					mopts[k] = req[k]
			res = Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
				req["cell"], req["sky"], req["block"], req["border"],
				req["sky_border"], req["block_border"], req["cross"], mopts)
	_mesh_commit(c, sy, res)


# mesh request：区段纯整数输入（可被替换执行器接管）
func _mesh_request(c: Vector2i, sy: int) -> Dictionary:
	var sec = _world._column_at(c).section_at(sy)
	var lb := _build_light_border(c, sy)
	return {
		"cx": c.x, "cz": c.y, "sy": sy,
		"vox": sec.ids, "sky": sec.sky, "block": sec.block_light,
		"opaque": _pal_table(sec, "opaque"), "solid": _pal_table(sec, "solid"),
		"tint": _pal_table(sec, "tint"), "cell": _pal_table(sec, "cell"),
		"cross": _pal_table(sec, "cross"),  # 票 W10-01 D8：cross 格 GDScript 侧补几何（桥只走 cube）
		# 票 R2-08：群系着色 / 水面动画参数透传（材质缝 meta tint_face；未写 → 空 = 不着色旧口径。色值走 shader uniform，不经请求）
		"tint_face": _pal_table(sec, "tint_face"),
		"fluid": _pal_table(sec, "fluid"),
		"fluid_border": _fluid_border(c, sy),  # 票 R2-09：区块边界邻格同种流体 1 bit（剔水|水 边界侧面）
		"atlas_grid": _atlas_seam()["grid"],  # 票 R2-02：UV 换算用图集每行格数（整数，桥协议不含）
		"border": _build_border(c, sy),
		"sky_border": lb[0], "block_border": lb[1],
	}


# 票 W5-01 契约 6：光照边界 [sky_border, block_border]（各 6 张 16×16）。
# 4 水平邻列同区段 + 本列上下区段；邻区段空 → 天光按 heightmap 口径（wy ≥ heightmap 15 / 0）、
# 方块光 0；世界顶以上天光 15、底以下 0。u/v 轴向与 _build_border / scan border 同。
func _build_light_border(c: Vector2i, sy: int) -> Array:
	var sky_b: Array = []
	var block_b: Array = []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(WorldTopology._SECTION * WorldTopology._SECTION)
		sky_b.append(b)
		var b2 := PackedByteArray()
		b2.resize(WorldTopology._SECTION * WorldTopology._SECTION)
		block_b.append(b2)
	for side in range(2):
		var sgn: int = 1 if side == 0 else -1
		var nxc := Vector2i(c.x + sgn, c.y)
		var nzc := Vector2i(c.x, c.y + sgn)
		var lx: int = 0 if side == 0 else WorldTopology._SECTION - 1
		var lz: int = 0 if side == 0 else WorldTopology._SECTION - 1
		for v in range(WorldTopology._SECTION):
			for u in range(WorldTopology._SECTION):
				# ±X：u = lz，v = ly；±Z：u = lx，v = ly
				var bx: PackedByteArray = sky_b[side]
				bx[u + WorldTopology._SECTION * v] = _light_sample(nxc, sy, lx, v, u, false)
				sky_b[side] = bx
				var bxb: PackedByteArray = block_b[side]
				bxb[u + WorldTopology._SECTION * v] = _light_sample(nxc, sy, lx, v, u, true)
				block_b[side] = bxb
				var bz: PackedByteArray = sky_b[4 + side]
				bz[u + WorldTopology._SECTION * v] = _light_sample(nzc, sy, u, v, lz, false)
				sky_b[4 + side] = bz
				var bzb: PackedByteArray = block_b[4 + side]
				bzb[u + WorldTopology._SECTION * v] = _light_sample(nzc, sy, u, v, lz, true)
				block_b[4 + side] = bzb
	for side in range(2):
		var nsy: int = sy + (1 if side == 0 else -1)
		var ly: int = 0 if side == 0 else WorldTopology._SECTION - 1
		for v in range(WorldTopology._SECTION):
			for u in range(WorldTopology._SECTION):
				# ±Y：u = lx，v = lz；邻格 ly = 0(+Y) / 15(−Y)
				var by: PackedByteArray = sky_b[2 + side]
				by[u + WorldTopology._SECTION * v] = _light_sample(c, nsy, u, ly, v, false)
				sky_b[2 + side] = by
				var byb: PackedByteArray = block_b[2 + side]
				byb[u + WorldTopology._SECTION * v] = _light_sample(c, nsy, u, ly, v, true)
				block_b[2 + side] = byb
	return [sky_b, block_b]


# 光照采样：列缺失 / 区段 null → heightmap 口径（方块光 0）；世界顶以上天光 15、底以下 0
func _light_sample(c: Vector2i, sy: int, lx: int, ly: int, lz: int, block_ch: bool) -> int:
	if sy < 0:
		return 0
	if sy >= Column._SECTION_COUNT:
		return 0 if block_ch else LightEngine.MAX_LEVEL
	var col = _world._column_at(c)
	if col == null:
		return 0 if block_ch else LightEngine.MAX_LEVEL
	var sec = col.section_at(sy)
	if sec == null:
		if block_ch:
			return 0
		var wy: int = sy * WorldTopology._SECTION + ly + WorldTopology._MIN_Y
		return LightEngine.MAX_LEVEL if wy >= col.heightmap[lx + WorldTopology._SECTION * lz] else 0
	var i: int = lx + WorldTopology._SECTION * (lz + WorldTopology._SECTION * ly)
	return sec.block_light[i] if block_ch else sec.sky[i]


# 票 W5-01 契约 3：edit 后天光列重算 job（LANE_EDIT，键 light:cx,cz，调度器去重 ⇒ 多次 edit 合一）。
# 前置 col.state ≥ LIT 且 4 邻 GENERATED；不满足重推自身一次（第二次放弃，_push_mesh_jobs 兜底）；
# 读并清 _light_cols → LightEngine.relight → 变化区段标脏 + 列 ≥ MESHED 则 _queue_mesh。
func _light_job(cx: int, cz: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		_world._light_cols.erase(c)
		_light_retried.erase(c)
		return
	if col.state < Column._LIT or not _neighbors_generated(c):
		if not _light_retried.has(c):
			_light_retried[c] = true
			_sched.push(_sched._LANE_EDIT, "light:%d,%d" % [cx, cz], _light_job.bind(cx, cz))
		else:
			_light_retried.erase(c)
		return
	_light_retried.erase(c)
	var cols: Array = _world._light_cols.get(c, {}).keys()
	var need_block: bool = _world._light_block.has(c)  # W5 审查 §3：编辑改了发光才跑 block_apply
	_world._light_cols.erase(c)
	_world._light_block.erase(c)
	if cols.is_empty() and not need_block:
		return
	var changed: Dictionary = LightEngine.relight(_world, c, cols, need_block)
	for sy_v: int in changed.keys():
		var sec = col.section_at(sy_v)
		if sec != null:
			sec.dirty_mesh = true
		_world._queue_mesh(c, sy_v)


# 票 W5-02 契约 2：邻区块方块光 job（编辑距边界 < MAX_LEVEL − 1 时由 world 推；键 light:nc:cx,cz，
# 无天光列、只跑 block_apply；前置 col ≥ LIT，不满足重推一次，第二次放弃）
func _block_light_job(cx: int, cz: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		_nlit_retried.erase(c)
		return
	if col.state < Column._LIT:
		if not _nlit_retried.has(c):
			_nlit_retried[c] = true
			_sched.push(_sched._LANE_EDIT, "light:nc:%d,%d" % [cx, cz],
				_block_light_job.bind(cx, cz))
		else:
			_nlit_retried.erase(c)
		return
	_nlit_retried.erase(c)
	var changed: Dictionary = LightEngine.block_apply(_world, c)
	for sy_v: int in changed.keys():
		var sec = col.section_at(sy_v)
		if sec != null:
			sec.dirty_mesh = true
		_world._queue_mesh(c, sy_v)


# mesh commit：写回区段（标脏复位 + 视图同步 + 碰撞挂树）并推进列状态
func _mesh_commit(c: Vector2i, sy: int, res) -> void:
	var col = _world._column_at(c)
	if col == null:
		return
	var sec = col.section_at(sy)
	if sec == null:
		# 票 R2-04：区段已挖空回收（set_block 全空气置 null）→ 视图同步清掉旧网格，不留幽灵面
		var gv = _views.get(c)
		if gv != null and is_instance_valid(gv):
			gv.clear_section(sy)
	elif res != null:
		sec.dirty_mesh = false
		var view = _views.get(c)
		if view != null and is_instance_valid(view):
			# 票 R2-12：碰撞体构建所需的区段实心位图由调用方传入（区段只读引用 + 实心调色板，口径同 _pal_table("solid")）；
			# GDScript 与 Web 批量桥两条路径都经此处，统一在这里补
			if res is Dictionary:
				(res as Dictionary)["section"] = sec
				(res as Dictionary)["solid_pal"] = _pal_table(sec, "solid")
			view.sync_section(sy, res, sy * 16 + WorldTopology._MIN_Y, _radius)
	if col.state >= Column._READY:
		return
	if col.state < Column._MESHED:
		col.state = Column._MESHED
	# R-02：只从待网格集合 erase 本区段（edit 重建的区段不在集合内 → 集合不受影响）；
	# 集合空才 READY——计数不可被非网格路径提前归零
	var pend: Dictionary = _pending_secs.get(c, {})
	pend.erase(sy)
	if pend.is_empty():
		_pending_secs.erase(c)
		col.state = Column._READY
		_notify_ready(c, col)
	else:
		_pending_secs[c] = pend


# gen → chunk_ready 帧数记录 + 通知 world（chunk_ready 信号 / 等待表）
func _notify_ready(c: Vector2i, col) -> void:
	if _gen_frame.has(c):
		_ready_frames[c] = _sched.stats.frames - int(_gen_frame[c])
		_gen_frame.erase(c)
	_world._notify_ready(c)


# unload job：modified 列交存档钩子（W1-07 前空）→ 释放视图节点 → 删列
func _do_unload(cx: int, cz: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		return
	if col.modified and Mc.get("save") != null:
		Mc.save._on_unload(col)
	var view = _views.get(c)
	if view != null and is_instance_valid(view):
		view.free()
	_views.erase(c)
	_gen_frame.erase(c)
	_ready_frames.erase(c)
	if _world._bridge != null:
		_world._bridge.cancel_column(cx, cz)  # W2-07：丢弃桥队列内该列请求
	for sy in range(Column._SECTION_COUNT):
		_sched.cancel("mesh:%d,%d,%d" % [cx, cz, sy])
	_world._drop_column(c)


# 调色板派生表：kind → PackedByteArray / Array（AIR 全 0；cube 且非流体 = opaque+solid）
# 票 R2-04：opaque 三态 —— def.cull_self = false 的 cube 写 2（分层实心：遮挡他者、本格同类相邻不剔面，
# _section_solid → border 同态）；solid 仍 0/1（solid 顶点流 / decor 判定不变）
# 票 R2-02：cell = Mc.world.block_material 的 atlas 映射（包 _setup 经材质缝写 meta：atlas_map / atlas_grid；
# 无映射 / 零包 → 占位 hash 格，占位图集照常）
func _pal_table(sec, kind: String) -> Variant:
	var n: int = sec.pal.size()
	var bytes := PackedByteArray()
	bytes.resize(n)
	var cells: Array = []
	cells.resize(n)
	var atlas := _atlas_seam()
	for i in range(n):
		cells[i] = PackedInt32Array()
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := Mc.blocks.get_def(s.def_id)
		var cube: bool = d.render_kind == &"cube" and not d.is_fluid
		match kind:
			"opaque":
				bytes[i] = (2 if not d.cull_self else 1) if cube else 0
			"solid":
				bytes[i] = 1 if cube else 0
			"tint":
				bytes[i] = 1 if d.tint else 0
			"cross":
				bytes[i] = 1 if d.render_kind == &"cross" else 0
			"fluid":
				bytes[i] = 1 if d.is_fluid else 0  # 票 R2-08：群系着色 / 水面动画参数透传（流体侧面 V 段）
			# 票 R2-08：群系着色 / 水面动画参数透传 —— 材质缝 meta tint_face（id → PackedInt32Array(6) 着色类）；缺 → 六面 0
			"tint_face":
				var tf: Variant = _world.block_material.get_meta(&"tint_face", null) if _world.block_material.has_meta(&"tint_face") else null
				var f6: Variant = (tf as Dictionary).get(s.def_id, null) if tf is Dictionary else null
				cells[i] = f6 if (f6 is PackedInt32Array and (f6 as PackedInt32Array).size() == 6) else PackedInt32Array([0, 0, 0, 0, 0, 0])
			"cell":
				cells[i] = Mesher.face_cells(s.def_id, d.render_kind == &"cross", atlas["map"], atlas["grid"])
	if kind == "cell" or kind == "tint_face":
		return cells
	return bytes


# 票 R2-02 材质缝：包在 block_material 上写的 meta（atlas_map = bake-block-atlas JSON；atlas_grid = 每行格数）；
# 未写 → 空 map + 16 格（占位图集口径）
func _atlas_seam() -> Dictionary:
	var mat: ShaderMaterial = _world.block_material
	var map_v: Variant = mat.get_meta(&"atlas_map", null) if mat.has_meta(&"atlas_map") else null
	return {
		"map": map_v if map_v is Dictionary else {},
		"grid": int(mat.get_meta(&"atlas_grid", Mesher.ATLAS_GRID)) if mat.has_meta(&"atlas_grid") else Mesher.ATLAS_GRID,
	}


# 区段实心性字节表（4096，border 构造用；三态随 _pal_table opaque —— R2-04：2 = 分层实心，邻区段叶|叶不剔）
func _section_solid(sec) -> PackedByteArray:
	var tab: PackedByteArray = _pal_table(sec, "opaque")
	var out := PackedByteArray()
	out.resize(WorldTopology._CELLS)
	for i in range(WorldTopology._CELLS):
		out[i] = tab[sec.ids[i]]
	return out


# border：6 面各 256 字节，取自邻列同高区段的实心性（邻区段 null → 0；邻列未 GENERATED 不可能）
func _build_border(c: Vector2i, sy: int) -> Array:
	var out: Array = []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(16 * 16)
		out.append(b)
	# ±X：邻列 (cx±1, cz)，u=z v=y；±Z：邻列 (cx, cz±1)，u=x v=y；±Y：本列 sy±1，u=x v=z
	#（Packed*Array 是 COW 值：从 Array 取出写完必须写回）
	# 票 R2-04 根因：取邻列的**邻接层**（+X 邻列 x=0 / −X 邻列 x=15，±Z 同理），与 _build_light_border 的 lx / lz 同口径；
	# 此前取成远层（x=15 / x=0）= 拿 16 格外的实心性剔面 → 列界处露天空（PO 截图草檐背面）
	var nx := [0, WorldTopology._SECTION - 1]
	var nz := [0, WorldTopology._SECTION - 1]
	for side in range(2):
		var sx = _nb_solid(Vector2i(c.x + (1 if side == 0 else -1), c.y), sy)
		var bx: PackedByteArray = out[side]
		if sx != null:
			for v in range(16):
				for u in range(16):
					bx[u + 16 * v] = sx[nx[side] + 16 * (u + 16 * v)]
		out[side] = bx
		var sz = _nb_solid(Vector2i(c.x, c.y + (1 if side == 0 else -1)), sy)
		var bz: PackedByteArray = out[4 + side]
		if sz != null:
			for v in range(16):
				for u in range(16):
					bz[u + 16 * v] = sz[u + 16 * (nz[side] + 16 * v)]
		out[4 + side] = bz
	var own = _world._column_at(c)
	for side in range(2):
		var nsy: int = sy + (1 if side == 0 else -1)
		var sec = own.section_at(nsy) if own != null else null
		var by: PackedByteArray = out[2 + side]
		if sec != null:
			var sb := _section_solid(sec)
			var ly: int = 0 if side == 0 else 15
			for v in range(16):
				for u in range(16):
					by[u + 16 * v] = sb[u + 16 * (v + 16 * ly)]
		out[2 + side] = by
	return out


# 邻列同高区段实心性；列缺失（理论上不可能）或区段 null → null（调用方写 0）
func _nb_solid(c: Vector2i, sy: int):
	var col = _world._column_at(c)
	if col == null or col.state < Column._GENERATED:
		return null
	var sec = col.section_at(sy)
	if sec == null:
		return null
	return _section_solid(sec)


# 票 R2-09：区块边界「邻格同种流体」1 bit 表（6 张 256，布局同 _build_border；±Y 两张恒 0）。
# 1 = 本区段边缘格是流体且邻列同高区段的邻接格是**同一种**流体（def_id 相等且 is_fluid）→ mesher 据此丢弃水|水 的边界侧面；
# 邻列 / 邻区段缺失、任一格非流体或种类不同 → 0（不丢：水|空气 的湖岸面照旧发）。
func _fluid_border(c: Vector2i, sy: int) -> Array:
	var out: Array = []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(16 * 16)
		out.append(b)
	var own = _world._column_at(c)
	var sec = own.section_at(sy) if own != null else null
	if sec == null:
		return out
	# 本区段调色板：槽 → 是否流体 + def_id（避免 1024 次 get_def）
	var n: int = sec.pal.size()
	var fluid_def: Array = []
	fluid_def.resize(n)
	for i in range(n):
		fluid_def[i] = &""
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := Mc.blocks.get_def(s.def_id)
		fluid_def[i] = s.def_id if d.is_fluid else &""
	# ±X：邻列 (cx±1, cz) 邻接层 x = 0 / 15，u=z v=y；±Z：邻列 (cx, cz±1) 邻接层 z = 0 / 15，u=x v=y（面号 = k<2 ? k : k+2）
	var edge := [15, 0, 15, 0]
	var nb_layer := [0, 15, 0, 15]
	for k in range(4):
		var f: int = k if k < 2 else k + 2
		var sgn: int = 1 if (k == 0 or k == 2) else -1
		var nbc := Vector2i(c.x + (sgn if k < 2 else 0), c.y + (0 if k < 2 else sgn))
		var ncol = _world._column_at(nbc)
		var nsec = ncol.section_at(sy) if (ncol != null and ncol.state >= Column._GENERATED) else null
		var bx: PackedByteArray = out[f]
		if nsec != null:
			var nids: PackedByteArray = nsec.ids
			var ids: PackedByteArray = sec.ids
			for v in range(16):
				for u in range(16):
					var own_i: int = (edge[k] + 16 * (u + 16 * v)) if k < 2 else (u + 16 * (edge[k] + 16 * v))
					var fd: StringName = fluid_def[ids[own_i]]
					if fd == &"":
						continue
					var nb_i: int = (nb_layer[k] + 16 * (u + 16 * v)) if k < 2 else (u + 16 * (nb_layer[k] + 16 * v))
					var ns: McBlockState = nsec.pal[nids[nb_i]]
					bx[u + 16 * v] = 1 if ns.def_id == fd else 0
		out[f] = bx
	return out
