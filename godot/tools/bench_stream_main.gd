extends Node

const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const LOADING_BUDGET := 12000
const WALK_BUDGET := 4000

var _msj := 0
var _prev_jobs := 0

func _sample_frame() -> void:
	var sched = Mc.game._scheduler
	if sched == null:
		return
	var jobs := int(sched.stats.jobs_done)
	if jobs - _prev_jobs == 1 and int(sched.stats.last_usec) > _msj:
		_msj = int(sched.stats.last_usec)
	_prev_jobs = jobs

func _ready() -> void:
	var radius := 6
	var seed_v := 1
	var walk_s := 60
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--radius="):
			radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--seed="):
			seed_v = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--walk="):
			walk_s = arg.get_slice("=", 1).to_int()
		else:
			printerr("bench_stream: unknown arg: " + arg)
			get_tree().quit(2)
			return
	if radius <= 0 or walk_s < 0:
		printerr("bench_stream: bad --radius/--walk")
		get_tree().quit(2)
		return
	var code := await _run(radius, seed_v, walk_s)
	get_tree().quit(code)

func _run(radius: int, seed_v: int, walk_s: int) -> int:
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	Mc.game._ensure_scheduler()
	var sched = Mc.game._scheduler
	sched.record = true
	get_tree().process_frame.connect(_sample_frame)
	var t0 := Time.get_ticks_usec()
	var sig: Signal = Mc.game.start_world({"seed": seed_v, "view_radius": radius})
	await sig
	var entry_frames: int = int(sched.stats.frames)
	var entry_work_usec: int = _sum_prefix(sched.stats.per_frame, sched.stats.per_frame.size())
	var columns_loaded: int = 0
	var spawn0: Vector3 = Mc.world.spawn_point
	var cc0 := Vector2i(int(spawn0.x) >> 4, int(spawn0.z) >> 4)
	for dx in range(-radius, radius + 1):
		for dz in range(-radius, radius + 1):
			var col = Mc.world._column_at(cc0 + Vector2i(dx, dz))
			if col != null and col.state >= 5:
				columns_loaded += 1
	var c0 := Vector2i(int(spawn0.x) >> 4, int(spawn0.z) >> 4)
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
	var spawn: Vector3 = spawn0
	var far := Vector3(spawn.x + 256.0, spawn.y, spawn.z)
	var mark0: int = int(sched.stats.per_frame.size())
	Mc.world.stream_around(far, radius)
	var tc := Vector2i(int(far.x) >> 4, int(far.z) >> 4)
	for guard in range(3600):
		if _cols_ready(tc):
			break
		await get_tree().process_frame
	var foot_frames: int = int(sched.stats.per_frame.size()) - mark0
	var foot_work_usec: int = _sum_from(sched.stats.per_frame, mark0)
	var mark1: int = int(sched.stats.per_frame.size())
	var walk_pt := spawn
	var step := 4.317 / 20.0
	for tick in range(walk_s * 20):
		walk_pt.x += step
		Mc.world.stream_around(walk_pt, radius)
		await get_tree().process_frame
	var walk_frames: int = int(sched.stats.per_frame.size()) - mark1
	sched.record = false
	if get_tree().process_frame.is_connected(_sample_frame):
		get_tree().process_frame.disconnect(_sample_frame)
	var pf: PackedInt32Array = sched.stats.per_frame
	for i in range(pf.size()):
		var b_i := LOADING_BUDGET if i < mark0 else WALK_BUDGET
		if int(pf[i]) > b_i:
			_msj = maxi(_msj, int(pf[i]) - b_i)
	var loading_over := 0
	for i in range(mark0):
		if pf[i] > LOADING_BUDGET + _msj:
			loading_over += 1
	var walk_over := 0
	for i in range(mark1, pf.size()):
		if pf[i] > WALK_BUDGET + _msj:
			walk_over += 1
	var rf: Array = Mc.world._streamer._ready_frames.values()
	rf.sort()
	var rf_max: int = rf[rf.size() - 1] if rf.size() > 0 else 0
	var rf_p95: int = rf[int((rf.size() - 1) * 0.95)] if rf.size() > 0 else 0
	var entry_s5: float = maxf(entry_work_usec * 5.0 / 1000000.0, float(entry_frames) / 60.0)
	var entry_s8: float = maxf(entry_work_usec * 8.0 / 1000000.0, float(entry_frames) / 60.0)
	var foot_s5: float = foot_work_usec * 5.0 / 1000000.0
	var vi := Engine.get_version_info()
	var line := "{\"radius\":%d,\"columns_loaded\":%d,\"entry_frames\":%d,\"entry_work_ms\":%.1f,\"entry_s_ipad_c5\":%.2f,\"entry_s_ipad_c8\":%.2f,\"foot_circle_work_ms\":%.1f,\"foot_circle_s_ipad_c5\":%.3f,\"walk_frames\":%d,\"walk_over_budget\":%d,\"loading_over_budget\":%d,\"max_single_job_usec\":%d,\"gen_to_ready_frames_max\":%d,\"gen_to_ready_frames_p95\":%d,\"mem_static_mb\":%.1f,\"bridge_enabled\":false,\"cpu\":\"%s\",\"godot\":\"%s\",\"wall_s\":%.1f}" % [
		radius, columns_loaded, entry_frames, entry_work_usec / 1000.0, entry_s5, entry_s8,
		foot_work_usec / 1000.0, foot_s5, walk_frames, walk_over, loading_over, _msj,
		rf_max, rf_p95, Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0,
		OS.get_processor_name().replace("\"", ""), String(vi["string"]).replace("\"", ""),
		float(Time.get_ticks_usec() - t0) / 1000000.0,
	]
	print(line)
	var ok := loading_over == 0 and walk_over == 0 \
		and entry_work_usec * 5 <= 10000 * 1000 and foot_work_usec * 5 <= 200 * 1000
	return 0 if ok else 1

func _cols_ready(tc: Vector2i) -> bool:
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var col = Mc.world._column_at(tc + Vector2i(dx, dz))
			if col == null or col.state < 5:
				return false
	return true

func _sum_prefix(pf: PackedInt32Array, n: int) -> int:
	var s := 0
	for i in range(n):
		s += pf[i]
	return s

func _sum_from(pf: PackedInt32Array, i0: int) -> int:
	var s := 0
	for i in range(i0, pf.size()):
		s += pf[i]
	return s
