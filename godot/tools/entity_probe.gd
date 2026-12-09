## entity_probe.gd — tools
## 职责：票 R2-12 契约 ③ 剖析探针（只读计时）——载 vanilla → 新世界（slot −1）→ 预热 1 s → 走动 60 s（玩家每物理帧前进 4.317 m/s，同 perf_probe）；
##   每物理帧把 Mc 子树物理相拆段（时间戳取自 McClock.tick 订阅序 + 插在 Mc 子树里的标记节点；tick 20 Hz = 每 3 个物理帧一次）：
##   ① 刻前回调 = tick 信号里早于本探针的订阅（时钟 / 自动存档 / 跟随流式 / 刷怪 tick / 包钩子），逐个订阅另出 p50 / p95
##   ② 实体 AI 刻 = tick 信号里晚于本探针的订阅（全部 McEntity._on_clock_tick：goal / 寻路 / 积分 / 表现层；仅 tick 帧），
##      并按 def.id 逐实体计时（p50 / p95 / max + 单次最慢样本）
##   ③ 实体物理帧 = 全部 McEntity._physics_process（move_and_slide；每物理帧）
##   ④ 其余（world / save / hud / input / game）；并报每帧非冻结 mob 数、实体总数、process 帧间隔超预算比例
## interface: 无（独立场景 tools/entity_probe.tscn；参数 --seed= --radius= --seconds= --tick-range=N（覆盖 rule entity_tick_range，对照用））
## 依赖: Mc 门面、packs/vanilla、McEntity._frozen / _on_clock_tick（白盒；订阅换同序计时包装，行为不变）；小探针节点 _Mark
## 可测性: 桌面实跑 Godot --path godot res://tools/entity_probe.tscn -- --seconds=60；输出 [entity_probe] 行供人工抄录
## 禁止事项: 不改 rule 数值（仅 --tick-range 对照模式经钩子覆盖 entity_tick_range 一项）；不落盘、不写存档；不进 T1 / T2 / T3 扫描域
extends Node

const WALK_SPEED := 4.317  # 原版步行速度 m/s（同 perf_probe）
const _NavScript := preload("res://mc_engine/internal/nav_grid.gd")  # 甲②：读寻路网格缓存大小（白盒）

var _seed := 1
var _radius := 8
var _seconds := 60
var _tick_range := -1.0
var _no_gen_animals := false  # --no-gen-animals（受控对照：地形生成概率压 0，只剩周期性刷新的 mob）

var _mark_phys: Node = null  # Mc 内紧随 entities 之后（全部实体 _physics_process 之后）
var _t0 := 0  # 刻前回调全部结束（本探针 tick 回调）
var _t1 := 0  # tick 信号发完（Mc.entities 首子标记）
var _t2 := 0  # 全部实体 _physics_process 结束
var _tfs := 0  # physics_frame 信号时刻（Mc 子树物理相起点）
var _t_pf := 0
var _phase := "entry"
var _pre_cb_us := 0  # 本 tick 内已包装的刻前回调合计
var _cb_us: Dictionary = {}  # 刻前订阅名 → PackedInt64Array
var _ent_us: Dictionary = {}  # def.id → PackedInt64Array（逐实体 _on_clock_tick）
var _ent_n: Dictionary = {}  # def.id → 已包装实体数
var _ent_top: Array = []  # 单次最慢样本 [{us, id}]
var _wrapped: Dictionary = {}  # 实体实例 id → 真
var _ents: Array[McEntity] = []  # 已包装（物理帧代调）的实体
var _ent_phys: Dictionary = {}  # def.id → PackedInt64Array（逐实体 _physics_process）
var _phys_spikes: Array = []  # 本帧最慢实体物理帧 > 5 ms：["id:us"]
var _s_pre: Array = []  # tick 帧：刻前回调合计
var _s_ai := PackedInt64Array()
var _s_phys := PackedInt64Array()
var _s_rest := PackedInt64Array()
var _s_active := PackedInt32Array()
var _s_total := PackedInt32Array()
var _s_wall := PackedInt64Array()
# 甲② 打点
var _seg_a := PackedInt64Array()
var _seg_b := PackedInt64Array()
var _s_items := PackedInt32Array()
var _spikes: Array = []
var _active_now := 0
var _frame_now := 0
var _cols_prev := -1
var _cols_change_frame := -1000


# 尖峰事实：实体所在列 ±1、区段 ±2 内的碰撞盒数；距上一次列数变化（就绪 / 卸载）的物理帧数；
# 寻路网格缓存是否在本 tick 前后变化（= 有网格被重建）；该帧活跃 mob 数、该实体是否带寻路、是否冻结
func _spike_facts(id: String, us: int, ent) -> Dictionary:
	var cache_before: int = _NavScript._ground_cache.size()
	var p: Vector3 = ent.global_position
	var cc: Vector2i = Vector2i(int(floor(p.x)) >> 4, int(floor(p.z)) >> 4)
	var near_boxes := 0
	var secs := 0
	var root: Node = Mc.world._chunk_root
	if root != null:
		for view in root.get_children():
			var vc := Vector2i(int(round((view as Node3D).position.x / 16.0)), int(round((view as Node3D).position.z / 16.0)))
			if absi(vc.x - cc.x) > 1 or absi(vc.y - cc.y) > 1:
				continue
			for mi in view.get_children():
				if absf((mi as Node3D).position.y + 8.0 - p.y) > 40.0:
					continue
				secs += 1
				for body in mi.get_children():
					for own in (body as CollisionObject3D).get_shape_owners():
						near_boxes += (body as CollisionObject3D).shape_owner_get_shape_count(own)
	return {
		"id": id.replace("minecraft:", ""), "ms": us / 1000, "frame": _frame_now,
		"cols_ago": _frame_now - _cols_change_frame, "nav_cache_delta": _NavScript._ground_cache.size() - cache_before,
		"near_boxes": near_boxes, "near_secs": secs, "active": _active_now,
		"has_nav": ent._nav != null, "frozen": bool(ent._frozen),
		"vlen": snappedf((ent.velocity as Vector3).length(), 0.01), "y": snappedf(p.y, 0.1),
	}


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--seed="):
			_seed = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--radius="):
			_radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--seconds="):
			_seconds = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--tick-range="):
			_tick_range = float(arg.get_slice("=", 1))
		elif arg == "--no-gen-animals":
			_no_gen_animals = true
		elif arg == "--cell-cache":
			_NavScript._cell_cache_enabled = true  # 对照：打开寻路按格缓存（缺省关）
		else:
			printerr("entity_probe: unknown arg: " + arg)
			get_tree().quit(2)
			return
	print("[entity_probe] headless=%s user_dir=%s tick_range_override=%s" % [
		DisplayServer.get_name() == "headless", OS.get_user_data_dir(), _tick_range])
	Mc.packs.load("res://packs/vanilla")
	if _tick_range >= 0.0 or _no_gen_animals:
		var base := Mc.hooks.get_hook(&"rule")
		var tr := _tick_range
		Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
			if tr >= 0.0 and name == &"entity_tick_range":
				return tr
			if _no_gen_animals and name == &"spawn_gen_passive_chance":
				return 0.0
			return base.call(name, default) if base.is_valid() else default)
	# 探针就位须早于任何实体 spawn（tick 订阅序 = 连接序）：刻前各订阅换同序计时包装，本探针的刻前结束标记排在其后
	_wrap_tick_connections()
	Mc.clock.tick.connect(_on_tick_pre)
	get_tree().physics_frame.connect(_on_phys_frame)
	var ok: bool = await Mc.game.start_world({"seed": _seed, "save_slot": -1, "view_radius": _radius})
	var mark_ai: Node = _Mark.new()
	mark_ai.name = "_ProbeAiMark"
	Mc.entities.add_child(mark_ai)
	Mc.entities.move_child(mark_ai, 0)
	mark_ai.hit.connect(_on_ai_done)
	mark_ai.drive.connect(_drive_phys)
	_mark_phys = _Mark.new()
	_mark_phys.name = "_ProbePhysMark"
	Mc.add_child(_mark_phys)
	Mc.move_child(_mark_phys, Mc.entities.get_index() + 1)
	_mark_phys.hit.connect(_on_phys_done)
	print("[entity_probe] started ok=%s physics_tps=%d" % [ok, Engine.physics_ticks_per_second])
	await get_tree().create_timer(1.0).timeout
	_phase = "record"
	await get_tree().create_timer(float(_seconds)).timeout
	_phase = "done"
	_report()
	Mc.game.end_world(false)
	await get_tree().process_frame
	get_tree().quit()


func _on_tick_pre(_n: int) -> void:
	_t0 = Time.get_ticks_usec()
	_s_pre.append(_pre_cb_us)
	_pre_cb_us = 0


func _on_ai_done() -> void:
	_t1 = Time.get_ticks_usec()


func _on_phys_done() -> void:
	_t2 = Time.get_ticks_usec()


func _on_phys_frame() -> void:
	_tfs = Time.get_ticks_usec()


func _process(_delta: float) -> void:
	var t := Time.get_ticks_usec()
	if _phase == "record" and _t_pf > 0:
		_s_wall.append(t - _t_pf)
	_t_pf = t


func _physics_process(delta: float) -> void:
	var t3 := Time.get_ticks_usec()
	if _phase == "record" and _t2 > 0:
		var has_tick := _t0 > 0
		if has_tick:
			_s_ai.append(_t1 - _t0)
		else:
			_seg_a.append(maxi(0, _t1 - _tfs))  # 非 tick 帧：物理相起点 → tick 信号发完（Mc.entities 自身 + 其前面的节点）
			_seg_b.append(maxi(0, _t2 - _t1))  # 非 tick 帧：各实体 _physics_process
		_s_phys.append(maxi(0, _t2 - _tfs))
		_s_rest.append(t3 - _t2)
		var active := 0
		var total := 0
		var items := 0
		for e in Mc.entities.all():
			if e != null and is_instance_valid(e) and e.def != null and e.def.kind == &"mob":
				total += 1
				if not bool(e.get("_frozen")):
					active += 1
			elif e != null and is_instance_valid(e) and e.def != null \
					and (e.def.kind == &"item" or e.def.kind == &"xp_orb"):
				items += 1
		_s_active.append(active)
		_s_total.append(total)
		_s_items.append(items)
		_active_now = active
		_frame_now = _s_phys.size()
		var cols := Mc.world._columns.size()
		if cols != _cols_prev:
			_cols_prev = cols
			_cols_change_frame = _frame_now
		if _s_phys.size() % 30 == 0:
			_wrap_entities()
		Mc.game.player.global_position.x += WALK_SPEED * delta
	_t0 = 0
	_t2 = 0


# 刻前订阅 → 同序计时包装（此刻已有的订阅 = autoload 级；实体的订阅在此之后才连，不在此表）
func _wrap_tick_connections() -> void:
	var orig: Array = []
	for c: Dictionary in Mc.clock.tick.get_connections():
		var cb: Callable = c["callable"]
		Mc.clock.tick.disconnect(cb)
		orig.append([cb.get_object(), cb.get_method(), int(c["flags"])])
	for item: Array in orig:
		var obj: Object = item[0]
		var mname: StringName = item[1]
		var key := "%s.%s" % [obj.get_class() if obj is Node else str(obj.get_script().resource_path.get_file()), mname]
		_cb_us[key] = PackedInt64Array()
		var flags: int = item[2]
		var arr: PackedInt64Array = _cb_us[key]
		Mc.clock.tick.connect(func(n: int) -> void:
			var t := Time.get_ticks_usec()
			obj.call(mname, n)
			var us := Time.get_ticks_usec() - t
			arr.append(us)
			_pre_cb_us += us, flags)


# 逐实体 tick 订阅 → 计时包装（按 def.id 归并）；录制期每 30 物理帧补包新 spawn 的实体
func _wrap_entities() -> void:
	if _phase != "record":
		return
	for e in Mc.entities.all():
		if e == null or not is_instance_valid(e) or _wrapped.has(e.get_instance_id()):
			continue
		if not Mc.clock.tick.is_connected(e._on_clock_tick):
			continue
		_wrapped[e.get_instance_id()] = true
		Mc.clock.tick.disconnect(e._on_clock_tick)
		var id: StringName = e.def.id
		if not _ent_us.has(id):
			_ent_us[id] = PackedInt64Array()
			_ent_n[id] = 0
		_ent_n[id] = int(_ent_n[id]) + 1
		var arr: PackedInt64Array = _ent_us[id]
		# 不在 lambda 里捕获实体本身（实体被释放后 lambda 捕获逐次报错刷屏）；字典持引用，调用前判有效
		var rec := {"e": e}
		Mc.clock.tick.connect(func(n: int) -> void:
			var ent: Variant = rec.get("e")
			if ent == null or not is_instance_valid(ent):
				return
			var t := Time.get_ticks_usec()
			ent._on_clock_tick(n)
			var us := Time.get_ticks_usec() - t
			arr.append(us)
			# 票 R2-12 甲②：单实体 tick > 30 ms 的尖峰打点（该帧的周边事实，定位来源用）
			if us > 30000 and _phase == "record":
				_spikes.append(_spike_facts(String(id), us, ent))
			_ent_top.append({"us": us, "id": String(id)}))


# Mc.entities 首子标记：tick 信号已发完（全部实体 _on_clock_tick 之后、实体 _physics_process 之前）
func _drive_phys(_delta: float) -> void:
	_t1 = Time.get_ticks_usec()


func _report() -> void:
	var n := _s_phys.size()
	var ai := _sorted(_s_ai)
	var phys := _sorted(_s_phys)
	var rest := _sorted(_s_rest)
	var act := _sorted_i(_s_active)
	var tot := _sorted_i(_s_total)
	var wall := _sorted(_s_wall)
	print("[entity_probe] frames=%d headless=%s tick_range=%s tick_frames=%d" % [
		n, DisplayServer.get_name() == "headless", _tick_range, ai.size()])
	for key: String in _cb_us:
		var s := Array(_cb_us[key])
		s.sort()
		print("[entity_probe] pre_cb[%s] n=%d p50/p95/p99/max ms=%s" % [key, s.size(), _q(s) if s.size() > 0 else "–"])
	print("[entity_probe] pre_callbacks_sum(tick frames) p50/p95/p99/max ms=%s" % _q(_sorted(_s_pre)))
	print("[entity_probe] entity_ai_tick(tick frames) p50/p95/p99/max ms=%s" % _q(ai))
	print("[entity_probe] entity_physics_process(every phys frame) p50/p95/p99/max ms=%s" % _q(phys))
	print("[entity_probe] rest(world/hud/game) p50/p95/p99/max ms=%s" % _q(rest))
	for id: String in _ent_us:
		var s2 := Array(_ent_us[id])
		s2.sort()
		print("[entity_probe] ent_tick[%s] entities=%d tick p50/p95/p99/max ms=%s n>2ms=%d n>10ms=%d sum_ms=%.0f" % [
			id, int(_ent_n[id]), _q(s2), _over(s2, 2000), _over(s2, 10000), _sum_ms(s2)])
	_ent_top.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["us"]) > int(b["us"]))
	var top: Array = []
	for i in range(mini(12, _ent_top.size())):
		top.append("%s:%d" % [_ent_top[i]["id"], int(_ent_top[i]["us"])])
	print("[entity_probe] slowest_entity_ticks(us)=%s" % str(top))
	var ts := _ent_top.duplicate()
	ts.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["us"]) > int(b["us"]))
	var top2: Array = []
	for i in range(mini(12, ts.size())):
		top2.append("%s:%d" % [ts[i]["id"], int(ts[i]["us"])])
	print("[entity_probe] slowest_entity_ticks(ms)=%s" % str(top2))
	print("[entity_probe] active_mobs p50/p95/max=%d/%d/%d total_mobs p50/p95/max=%d/%d/%d" % [
		act[n / 2], act[mini(n - 1, int(n * 0.95))], act.back(), tot[n / 2], tot[mini(n - 1, int(n * 0.95))], tot.back()])
	print("[entity_probe] process_frames=%d interval p50/p95/p99/max ms=%s over16.7=%d (%.1f%%) over50=%d" % [
		wall.size(), _q(wall), _over(wall, 16667), 100.0 * _over(wall, 16667) / maxf(1.0, wall.size()), _over(wall, 50000)])


	print("[entity_probe] collider_faces(section trimesh) %s" % _collider_face_stats())
	# 甲②：非 tick 帧的物理相拆两段（定位全冻结对照里实体物理帧 p95 的余量）+ 尖峰事实表
	var sa := _sorted(_seg_a)
	var sb := _sorted(_seg_b)
	var it := _sorted_i(_s_items)
	print("[entity_probe] non_tick_frames seg_a(pre_entities_nodes+entities_svc) p50/p95/p99/max ms=%s | seg_b(entity_physics) p50/p95/p99/max ms=%s | items p50/max=%d/%d" % [
		_q(sa), _q(sb), it[it.size() / 2], it.back()])
	print("[entity_probe] entity_ticks_over_30ms n=%d" % _spikes.size())
	for s: Dictionary in _spikes.slice(0, 14):
		print("[entity_probe] spike %s" % str(s))


func _collider_face_stats() -> String:
	var counts: Array = []
	var boxes: Array = []
	var trimesh := 0
	var nodes := 0
	var root: Node = Mc.world._chunk_root
	if root != null:
		nodes = root.find_children("*", "", true, false).size()
		for body in root.find_children("*", "StaticBody3D", true, false):
			var st: CollisionObject3D = body
			var n := 0
			for own in st.get_shape_owners():
				for k in range(st.shape_owner_get_shape_count(own)):
					var sh = st.shape_owner_get_shape(own, k)
					if sh is ConcavePolygonShape3D:
						trimesh += 1
						counts.append((sh as ConcavePolygonShape3D).get_faces().size() / 3)
					else:
						n += 1
			if n > 0:
				boxes.append(n)
	boxes.sort()
	counts.sort()
	var bs := "boxes/section none" if boxes.is_empty() else "boxes/section n=%d p50=%d p95=%d max=%d total=%d" % [
		boxes.size(), boxes[boxes.size() / 2], boxes[mini(boxes.size() - 1, int(boxes.size() * 0.95))], boxes.back(),
		int(boxes.reduce(func(a: int, b: int) -> int: return a + b, 0))]
	var ts := "trimesh=0" if counts.is_empty() else "trimesh n=%d faces p50=%d max=%d" % [trimesh, counts[counts.size() / 2], counts.back()]
	return "%s | %s | chunk_root_nodes=%d" % [bs, ts, nodes]


func _sorted(a) -> Array:
	var out := Array(a)
	out.sort()
	return out


func _sorted_i(a: PackedInt32Array) -> Array:
	var out := Array(a)
	out.sort()
	return out


func _q(s: Array) -> String:
	var n := s.size()
	return "%.3f / %.3f / %.3f / %.3f" % [s[n / 2] / 1000.0, s[mini(n - 1, int(n * 0.95))] / 1000.0,
		s[mini(n - 1, int(n * 0.99))] / 1000.0, s.back() / 1000.0]


func _sum_ms(s: Array) -> float:
	var n := 0
	for v in s:
		n += int(v)
	return n / 1000.0


func _over(s: Array, thr: int) -> int:
	var n := 0
	for v in s:
		if int(v) > thr:
			n += 1
	return n


# 探针节点：自己的 _physics_process 入口即发 hit（父节点 _physics_process 之后、各自其余子节点之前 / 之后）
class _Mark extends Node:
	signal hit
	signal drive

	func _ready() -> void:
		set_physics_process(true)

	func _physics_process(delta: float) -> void:
		hit.emit()
		drive.emit(delta)
