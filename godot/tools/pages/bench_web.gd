## bench_web.gd — tool
## 职责：W2-06 Web 基准页 —— loading 进场墙钟 entry_s → 脚下圈 foot_circle_s → 60 s 墙钟走动；
##       per_frame / gen_to_ready / bridge_* 白盒写 user://bench/web.json + console.log + Label。
##       票 R2-06：entry_s = 进场就绪内圈（ready_radius 2）就绪墙钟，非 R 全就绪。
##       （票 W4-05 契约 ⑥：诊断工具页自 app/ 迁 tools/pages/，不再算第三层样例）
## interface: _ready()（自跑一次；无公开成员）
## 依赖: Mc 门面、app/loading、packs/vanilla（生成器随包注册）、internal/chunk_mesher（关桥探针）
## 可测性: Web 实跑 export-web.ps1 → serve-web.mjs → web_bench_cdp_run.mjs（?scene=bench&bridge=on|off）
## 禁止事项: 不改桥协议 / N / 预算 / 半径；pass 按 A-02-补 ①② + parity/fallbacks；不下 SP-1 结论
extends Node

const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const WALK_BUDGET := 4000
const WALK_S := 60

var _msj := 0  # 观测最大单 job µs：桥开 = 批次 job（last_batch_usec 采样）；桥关 = 计时执行器


func _ready() -> void:
	if OS.has_feature("web"):
		# headless 实测装具：requestPointerLock 无用户手势会抛 WrongDocumentError 并打断引擎帧循环
		# → 页内覆写为 no-op（只影响本基准页的自动测量，不进玩法路径）
		JavaScriptBridge.eval(
			"HTMLCanvasElement.prototype.requestPointerLock=function(){};document.exitPointerLock=function(){};", true)
	_run()


func _run() -> void:
	var loading: Node = load("res://app/loading.tscn").instantiate()
	add_child(loading)
	await get_tree().process_frame  # 票 R2-12 ②：加载页先画一帧，再载包（与 app/play 同序）
	if not is_inside_tree():
		return
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")  # 生成器随包 _setup 注册（票 W4-05 契约 ⑤）
	var t_entry := Time.get_ticks_usec()
	var sig: Signal = Mc.game.start_world({"seed": 1, "view_radius": 6})
	# 票 R2-06：加载页显式按进场就绪圈内圈 ready_radius = 2 计数 → entry_s 自此为「内圈就绪」口径，
	# 与 2026-12-04 实测的 8.61 / 8.71 s（R=6 全部 169 列 READY）不可直接比；全量 R 对照由 tools/perf_probe 覆盖
	loading.start(sig, 6, 2)
	await loading.finished
	var entry_s := float(Time.get_ticks_usec() - t_entry) / 1000000.0
	# 脚下圈：远点（+256 x，必在已加载环外）9 列 READY 墙钟
	var spawn: Vector3 = Mc.world.spawn_point
	# max_single_job_usec 校准：出生列一个真实区段 build + 视野外一列 gen 各计时一次
	#（执行器接缝不能回非 null 结果 —— HANDLED 哨兵严格比较 —— 故离线探针，同桌面口径）
	var c0 := Vector2i(int(spawn.x) >> 4, int(spawn.z) >> 4)
	var col0 = Mc.world._column_at(c0)
	for sy in range(24):
		var sec = col0.section_at(sy) if col0 != null else null
		if sec == null:
			continue
		var req: Dictionary = Mc.world._streamer._mesh_request(c0, sy)
		var tm := Time.get_ticks_usec()
		_Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
			req["cell"], req["sky"], req["block"], req["border"],
			req["sky_border"], req["block_border"])
		_msj = maxi(_msj, int(Time.get_ticks_usec() - tm))
		break
	var gc := Vector2i(c0.x, c0.y + 64)
	var tg := Time.get_ticks_usec()
	Mc.world._gen_chunk(gc.x, gc.y)
	_msj = maxi(_msj, int(Time.get_ticks_usec() - tg))
	var far := Vector3(spawn.x + 256.0, spawn.y, spawn.z)
	var t_foot := Time.get_ticks_usec()
	Mc.world.stream_around(far, 6)
	var tc := Vector2i(int(far.x) >> 4, int(far.z) >> 4)
	var guard := 0
	while guard < 7200 and not _cols_ready(tc):
		guard += 1
		await get_tree().process_frame
	var foot_circle_s := float(Time.get_ticks_usec() - t_foot) / 1000000.0
	# 走动 60 s 墙钟：+x 4.317 格/s（按真实帧 delta 推进），per_frame 记录走动窗
	var sched = Mc.world._scheduler
	var b = Mc.world._bridge
	sched.record = true
	var pf0: int = int(sched.stats.per_frame.size())
	var walk_pt := spawn
	var t_walk := Time.get_ticks_usec()
	var last_batch := 0
	var frames := 0
	var prev_batches := int(b.stats.batches) if b != null else 0
	var prev_jobs := int(sched.stats.jobs_done)
	while float(Time.get_ticks_usec() - t_walk) < float(WALK_S) * 1000000.0:
		var now := Time.get_ticks_usec()
		var dt := float(now - t_walk) / 1000000.0
		t_walk = now
		walk_pt.x += 4.317 * minf(dt, 0.1)
		Mc.world.stream_around(walk_pt, 6)
		await get_tree().process_frame
		frames += 1
		# 单 job 帧采样（桥关 / GDScript job）：jobs_done 增量=1 的帧其 last_usec 即单 job
		var jobs := int(sched.stats.jobs_done)
		if jobs - prev_jobs == 1 and int(sched.stats.last_usec) > _msj:
			_msj = int(sched.stats.last_usec)
		prev_jobs = jobs
		if b != null:
			var bt: int = int(b.stats.batches)
			if bt > prev_batches and int(b.stats.last_batch_usec) > _msj:
				_msj = int(b.stats.last_batch_usec)
			prev_batches = bt
	sched.record = false
	# 走动窗统计
	var pf: PackedInt32Array = sched.stats.per_frame
	# 真·最大单 job 估计：满帧超支 ≈ 其最后一个 job 时长（开始前检查语义）；与采样取大
	for i in range(pf0, pf.size()):
		if int(pf[i]) > WALK_BUDGET:
			_msj = maxi(_msj, int(pf[i]) - WALK_BUDGET)
	var walk_over := 0
	var pf_max := 0
	for i in range(pf0, pf.size()):
		var v := int(pf[i])
		if v > pf_max:
			pf_max = v
		if v > WALK_BUDGET + _msj:
			walk_over += 1
	var sorted_pf: Array = []
	for i in range(pf0, pf.size()):
		sorted_pf.append(int(pf[i]))
	sorted_pf.sort()
	var pf_p95: int = sorted_pf[int((sorted_pf.size() - 1) * 0.95)] if sorted_pf.size() > 0 else 0
	var rf: Array = Mc.world._streamer._ready_frames.values()
	rf.sort()
	var rf_max: int = rf[rf.size() - 1] if rf.size() > 0 else 0
	var rf_p95: int = rf[int((rf.size() - 1) * 0.95)] if rf.size() > 0 else 0
	# 桥白盒（桥为 null 时全 false / 0）
	var st: Dictionary = {
		"enabled": false, "parity_ok": false, "gen_ok": false, "mesh_ok": false,
		"batches": 0, "sections": 0, "n_mean": 0.0, "n_max": 0, "c_ema_usec": 0,
		"fallbacks": {"mesh": 0, "gen": 0, "slow": 0},
	}
	if b != null:
		st = b.stats.duplicate(true)
	var fb_all_zero: bool = int(st.fallbacks.mesh) == 0 and int(st.fallbacks.gen) == 0 \
		and int(st.fallbacks.slow) == 0
	var parity: bool = bool(st.parity_ok) and bool(st.gen_ok) and bool(st.mesh_ok)
	var pass_v := "null"
	if bool(st.enabled):
		var p: bool = parity and fb_all_zero and entry_s <= 10.0 \
			and walk_over == 0 and foot_circle_s <= 0.2
		pass_v = "true" if p else "false"
	var line := "{\"scene\":\"bench\",\"ready_radius\":2,\"bridge_enabled\":%s,\"entry_s\":%.3f,\"foot_circle_s\":%.3f,\"walk_s_target\":%d,\"walk_frames\":%d,\"walk_over_budget\":%d,\"per_frame_max_usec\":%d,\"per_frame_p95_usec\":%d,\"max_single_job_usec\":%d,\"gen_to_ready_frames_max\":%d,\"gen_to_ready_frames_p95\":%d,\"parity_ok\":%s,\"gen_ok\":%s,\"mesh_ok\":%s,\"fallbacks\":{\"mesh\":%d,\"gen\":%d,\"slow\":%d},\"batches\":%d,\"sections\":%d,\"n_mean\":%.1f,\"n_max\":%d,\"c_ema_usec\":%d,\"pass\":%s}" % [
		"true" if bool(st.enabled) else "false", entry_s, foot_circle_s, WALK_S, frames,
		walk_over, pf_max, pf_p95, _msj, rf_max, rf_p95,
		"true" if parity else "false", "true" if bool(st.gen_ok) else "false",
		"true" if bool(st.mesh_ok) else "false",
		int(st.fallbacks.mesh), int(st.fallbacks.gen), int(st.fallbacks.slow),
		int(st.batches), int(st.sections), float(st.n_mean), int(st.n_max),
		int(st.c_ema_usec), pass_v,
	]
	print(line)
	var dir := "user://bench"
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open(dir + "/web.json", FileAccess.WRITE)
	if f != null:
		f.store_string(line)
		f.close()
	if OS.has_feature("web"):
		JavaScriptBridge.eval("console.log('%s')" % line.replace("'", "\\'"), true)
	var label := Label.new()
	label.text = line
	add_child(label)


func _cols_ready(tc: Vector2i) -> bool:
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var col = Mc.world._column_at(tc + Vector2i(dx, dz))
			if col == null or col.state < 5:  # 5 = READY（app 层字面量，同 bridge_check）
				return false
	return true
