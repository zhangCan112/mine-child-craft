extends Node

const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const KINDS: Array[String] = ["gen", "prelight", "mesh", "light", "relight", "unload", "other"]
const WALK_SPEED := 4.317
const PHYS_HZ := 60.0
const FRAME_BUDGET_US := 16667
const PEAK_WINDOW_FRAMES := 60

var _mode := "walk"
var _seconds := 60
var _seed := 1
var _slot := 1
var _warmup := 1
var _radius := -1
var _ready_radius := -1
var _tag := ""
var _no_gen_animals := false
var _pos := Vector2.ZERO
var _has_pos := false
var _dir := Vector2(1, 0)
var _terrain_walk := false
var _face_walk := false

var _phase := "entry"
var _t_frame := 0
var _t_phys := 0
var _t_tick_early := 0
var _t_tick_mid := 0
var _frame_phys := 0
var _frame_hud := 0
var _frame_ai := 0
var _frame_jobs: Dictionary = {}
var _frame_job_list: Array = []
var _frame_max_job: Dictionary = {}
var _t_record := 0
var _record_wall := 0
var _crossings := 0
var _died := false

var _entry := {}

var s_frame := PackedInt32Array()
var s_delta := PackedInt32Array()
var s_sched := PackedInt32Array()
var s_phys := PackedInt32Array()
var s_pending := PackedInt32Array()
var s_draw := PackedInt32Array()
var s_prims := PackedInt64Array()
var s_tproc := PackedInt32Array()
var s_tphys := PackedInt32Array()
var s_entities := PackedInt32Array()
var s_columns := PackedInt32Array()
var s_kind: Dictionary = {}
var j_kind: Dictionary = {}
var s_ai := PackedInt32Array()
var s_hud := PackedInt32Array()
var s_pre := PackedInt32Array()
var _orphan_max := 0
var _mem_max := 0
var _vmem_max := 0
var s_objects := PackedInt32Array()
var _over_rows: Array = []

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--mode="):
			_mode = arg.get_slice("=", 1)
		elif arg.begins_with("--seconds="):
			_seconds = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--seed="):
			_seed = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--slot="):
			_slot = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--warmup="):
			_warmup = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--radius="):
			_radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--ready-radius="):
			_ready_radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--tag="):
			_tag = arg.get_slice("=", 1)
		elif arg == "--no-gen-animals":
			_no_gen_animals = true
		elif arg.begins_with("--pos="):
			var pp := arg.get_slice("=", 1).split(",")
			_pos = Vector2(pp[0].to_float(), pp[1].to_float())
			_has_pos = true
		elif arg.begins_with("--dir="):
			var dd := arg.get_slice("=", 1).split(",")
			_dir = Vector2(dd[0].to_float(), dd[1].to_float())
			if _dir.length_squared() > 0.0:
				_dir = _dir.normalized()
		elif arg == "--terrain-walk":
			_terrain_walk = true
		elif arg == "--face-walk":
			_face_walk = true
		else:
			printerr("perf_probe: unknown arg: " + arg)
			get_tree().quit(2)
			return
	if (_mode != "walk" and _mode != "stand") or _seconds <= 0 or _warmup < 0:
		printerr("perf_probe: bad --mode/--seconds/--warmup")
		get_tree().quit(2)
		return
	for k: String in KINDS:
		s_kind[k] = PackedInt32Array()
		j_kind[k] = PackedInt32Array()
	get_tree().process_frame.connect(_on_process_frame)
	get_tree().physics_frame.connect(_on_physics_frame)
	Mc.clock.tick.connect(_on_tick_early)
	_run()

func _run() -> void:
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	if _no_gen_animals:
		var base_rule := Mc.hooks.get_hook(&"rule")
		Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
			if name == &"spawn_gen_passive_chance":
				return 0.0
			return base_rule.call(name, default) if base_rule.is_valid() else default)
	Mc.game._ensure_scheduler()
	var sched = Mc.game._scheduler
	sched.trace = _on_job
	sched.record = true
	var f0: int = int(sched.stats.frames)
	var o0: int = int(sched.stats.over_budget_frames)
	for k: String in KINDS:
		_frame_jobs[k] = 0
	var t0 := Time.get_ticks_usec()
	var opts: Dictionary = {"seed": _seed, "save_slot": _slot}
	if _radius >= 0:
		opts["view_radius"] = _radius
	if _ready_radius >= 0:
		opts["ready_radius"] = _ready_radius
	var sig: Signal = Mc.game.start_world(opts)
	await sig
	var entry_us := Time.get_ticks_usec() - t0
	var pl = Mc.game.player
	_entry = {
		"wall_s": _r(entry_us / 1000000.0, 2),
		"frames": int(sched.stats.frames) - f0,
		"over_budget_frames": int(sched.stats.over_budget_frames) - o0,
		"jobs": _jobs_summary(j_kind),
		"max_job_ms": _r(float(_frame_max_job.get("us", 0)) / 1000.0, 2),
		"max_job_key": String(_frame_max_job.get("key", "")),
		"columns_loaded": Mc.world._columns.size(),
		"radius": Mc.game._radius,
		"ready_radius": Mc.game._ready_radius,
		"loaded_from_slot": Mc.game._loaded_from_slot,
		"time_of_day": Mc.clock.time_of_day,
		"tick_count": Mc.clock.tick_count,
	}
	print("perf_probe: entry %.2f s, %d frames, over %d, radius %d, ready_radius %d" % [
		_r(entry_us / 1000000.0, 2), _entry["frames"], _entry["over_budget_frames"], Mc.game._radius,
		Mc.game._ready_radius])
	Mc.clock.tick.connect(_on_tick_mid)
	Mc.clock.tick.connect(_on_tick_late)
	if _has_pos:
		var py := _ground_y(_pos.x, _pos.y)
		var p := Vector3(_pos.x, py, _pos.y)
		Mc.world.stream_around(p, Mc.game._radius)
		await Mc.world.ready_at(p)
		pl.teleport(p)
		await get_tree().process_frame
	if _face_walk:
		pl.rotation.y = atan2(-_dir.x, -_dir.y)
	_walk_pos = pl.global_position
	_last_cc = Vector2i(int(floor(_walk_pos.x)) >> 4, int(floor(_walk_pos.z)) >> 4)
	j_kind_clear()
	_frame_max_job = {}
	await get_tree().create_timer(float(_warmup)).timeout
	_phase = "record"
	_t_record = Time.get_ticks_usec()
	_t_frame = _t_record
	while _phase == "record":
		await get_tree().process_frame
	sched.trace = Callable()
	sched.record = false
	var unit := _offline_units()
	var res := _summarize(unit)
	_write(res)

func _on_process_frame() -> void:
	var now := Time.get_ticks_usec()
	if _phase == "record":
		s_frame.append(now - _t_frame)
	_t_frame = now

func _on_physics_frame() -> void:
	_t_phys = Time.get_ticks_usec()

func _physics_process(_delta: float) -> void:
	var now := Time.get_ticks_usec()
	if _phase != "record":
		return
	s_phys.append(now - _t_phys)
	_frame_phys += now - _t_phys
	if _mode == "walk":
		_walk_step()

func _on_tick_early(_n: int) -> void:
	_t_tick_early = Time.get_ticks_usec()

func _on_tick_mid(_n: int) -> void:
	if _phase != "record":
		return
	var now := Time.get_ticks_usec()
	var d := now - _t_tick_early
	s_hud.append(d)
	_frame_hud += d
	_t_tick_mid = now

func _on_tick_late(_n: int) -> void:
	if _phase != "record":
		return
	var now := Time.get_ticks_usec()
	var d := now - _t_tick_mid
	s_ai.append(d)
	_frame_ai += d
	var pre: int = _t_tick_early - _t_phys
	s_pre.append(maxi(pre, 0))

func _on_job(key: String, usec: int, _frame: int) -> void:
	var k := _kind_of(key)
	if _phase == "record":
		_frame_jobs[k] = int(_frame_jobs.get(k, 0)) + usec
		_frame_job_list.append({"key": key, "us": usec})
		var arr: PackedInt32Array = j_kind[k]
		arr.append(usec)
		j_kind[k] = arr
		var m: Dictionary = _frame_max_job
		if usec > int(m.get("us", 0)):
			_frame_max_job = {"key": key, "us": usec, "phase": _phase}
	elif _phase == "entry":
		var arr2: PackedInt32Array = j_kind[k]
		arr2.append(usec)
		j_kind[k] = arr2
		var m2: Dictionary = _frame_max_job
		if usec > int(m2.get("us", 0)):
			_frame_max_job = {"key": key, "us": usec, "phase": _phase}

func _kind_of(key: String) -> String:
	if key.begins_with("gen:"):
		return "gen"
	if key.begins_with("mesh:"):
		return "mesh"
	if key.begins_with("light:nc:"):
		return "light"
	if key.begins_with("light:pre:"):
		return "prelight"
	if key.begins_with("light:"):
		return "relight"
	if key.begins_with("unload:"):
		return "unload"
	return "other"

var _walk_pos := Vector3.ZERO
var _last_cc := Vector2i.ZERO

func _ground_y(x: float, z: float) -> float:
	var fx: int = int(floor(x))
	var fz: int = int(floor(z))
	if _terrain_walk:
		var b = preload("res://packs/vanilla/gen/biomes_overworld.gd")
		return float(b.height_at(Mc.world.seed, fx, fz) + 1)
	var col = Mc.world._column_at(Vector2i(fx >> 4, fz >> 4))
	if col != null and col.state >= _Column._GENERATED:
		var hm: int = col.heightmap[(fx & 15) + 16 * (fz & 15)]
		if hm > 0:
			return float(hm)
	return _walk_pos.y

func _walk_step() -> void:
	var pl = Mc.game.player
	if pl == null or not is_instance_valid(pl):
		return
	_walk_pos.x += _dir.x * WALK_SPEED / PHYS_HZ
	_walk_pos.z += _dir.y * WALK_SPEED / PHYS_HZ
	var fx: float = floor(_walk_pos.x)
	var fz: float = floor(_walk_pos.z)
	var cc := Vector2i(int(fx) >> 4, int(fz) >> 4)
	if _terrain_walk or _walk_pos.y == 0.0:
		var hm := _ground_y(_walk_pos.x, _walk_pos.z)
		if hm > 0.0:
			_walk_pos.y = hm
	else:
		var col = Mc.world._column_at(cc)
		if col != null and col.state >= _Column._GENERATED:
			var hm2: int = col.heightmap[(int(fx) & 15) + 16 * (int(fz) & 15)]
			if hm2 > 0:
				_walk_pos.y = float(hm2)
	if cc != _last_cc:
		_last_cc = cc
		_crossings += 1
		Mc.world.stream_around(_walk_pos, Mc.game._radius)
	pl.teleport(_walk_pos)

func _process(delta: float) -> void:
	if _phase != "record":
		return
	var now := Time.get_ticks_usec()
	var elapsed := now - _t_record
	var sched = Mc.game._scheduler
	var frame_us := int(s_frame[s_frame.size() - 1]) if s_frame.size() > 0 else 0
	s_delta.append(int(delta * 1000000.0))
	var su: int = int(sched.stats.last_usec)
	s_sched.append(su)
	s_pending.append(sched.pending())
	s_draw.append(int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)))
	s_prims.append(int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)))
	s_tproc.append(int(float(Performance.get_monitor(Performance.TIME_PROCESS)) * 1000000.0))
	s_tphys.append(int(float(Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS)) * 1000000.0))
	s_objects.append(int(Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME)))
	var orph := int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT))
	_orphan_max = maxi(_orphan_max, orph)
	_mem_max = maxi(_mem_max, int(Performance.get_monitor(Performance.MEMORY_STATIC)))
	_vmem_max = maxi(_vmem_max, int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)))
	s_entities.append(Mc.entities.get_child_count())
	s_columns.append(Mc.world._columns.size())
	var row := {"t": _r(elapsed / 1000000.0, 2), "frame_ms": _r(frame_us / 1000.0, 2),
		"sched_ms": _r(su / 1000.0, 2), "phys_ms": _r(_frame_phys / 1000.0, 2),
		"ai_ms": _r(_frame_ai / 1000.0, 2), "hud_ms": _r(_frame_hud / 1000.0, 2),
		"pending": sched.pending(), "entities": Mc.entities.get_child_count()}
	var kmax := 0
	var kmax_k := ""
	for k: String in KINDS:
		var v: int = int(_frame_jobs.get(k, 0))
		var arr: PackedInt32Array = s_kind[k]
		arr.append(v)
		s_kind[k] = arr
		row[k + "_ms"] = _r(v / 1000.0, 2)
		if v > kmax:
			kmax = v
			kmax_k = k
		_frame_jobs[k] = 0
	if frame_us > FRAME_BUDGET_US:
		var rest := frame_us - su - _frame_phys
		if su >= _frame_phys and su >= rest and kmax > 0:
			row["cause"] = "job:" + kmax_k
		elif _frame_phys >= su and _frame_phys >= rest:
			if _frame_ai >= _frame_hud and _frame_ai >= _frame_phys - _frame_ai - _frame_hud:
				row["cause"] = "physics:entity_ai"
			elif _frame_hud >= _frame_phys - _frame_hud - _frame_ai:
				row["cause"] = "physics:hud_tick"
			else:
				row["cause"] = "physics:pre(clock/spawner/player)"
		else:
			row["cause"] = "render/engine/other"
		var jl: Array = _frame_job_list.duplicate()
		jl.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["us"]) > int(b["us"]))
		row["jobs"] = jl.slice(0, 4)
		_over_rows.append(row)
	_frame_job_list.clear()
	_frame_phys = 0
	_frame_hud = 0
	_frame_ai = 0
	var pl = Mc.game.player
	if pl != null and is_instance_valid(pl) and pl._dead and not _died:
		_died = true
		push_warning("perf_probe: 玩家在录制中死亡（t=%.1f s）" % (elapsed / 1000000.0))
	_record_wall = elapsed
	if elapsed >= _seconds * 1000000:
		_phase = "done"

func _offline_units() -> Dictionary:
	var world = Mc.world
	var pl = Mc.game.player
	var base := Vector2i.ZERO
	if pl != null and is_instance_valid(pl):
		base = Vector2i(int(floor(pl.global_position.x)) >> 4, int(floor(pl.global_position.z)) >> 4)
	var bc := base + Vector2i(512, 512)
	var cols: Array = []
	var gen_us: Array = []
	var sky_us: Array = []
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var c := bc + Vector2i(dx, dz)
			if world._columns.has(c):
				continue
			var t0 := Time.get_ticks_usec()
			var col = world._gen_chunk(c.x, c.y)
			gen_us.append(Time.get_ticks_usec() - t0)
			t0 = Time.get_ticks_usec()
			_LightEngine.sky_apply(col)
			sky_us.append(Time.get_ticks_usec() - t0)
			cols.append(c)
	var out := {"gen_us": _stats(gen_us), "sky_apply_us": _stats(sky_us), "columns": cols.size()}
	var t1 := Time.get_ticks_usec()
	var changed: Dictionary = _LightEngine.sky_spread(world, bc)
	out["sky_spread_us"] = Time.get_ticks_usec() - t1
	out["sky_spread_changed_secs"] = changed.size()
	var t2 := Time.get_ticks_usec()
	_LightEngine.block_apply(world, bc)
	out["block_apply_us"] = Time.get_ticks_usec() - t2
	var req_us: Array = []
	var build_us: Array = []
	var verts := PackedInt32Array()
	var center = world._column_at(bc)
	var streamer = world._streamer
	for sy in range(_Column._SECTION_COUNT):
		if center == null or center.section_at(sy) == null:
			continue
		var t3 := Time.get_ticks_usec()
		var req: Dictionary = streamer._mesh_request(bc, sy)
		req_us.append(Time.get_ticks_usec() - t3)
		t3 = Time.get_ticks_usec()
		var res = _Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
			req["cell"], req["sky"], req["block"], req["border"],
			req["sky_border"], req["block_border"], req["cross"], {"atlas_grid": req["atlas_grid"]})
		build_us.append(Time.get_ticks_usec() - t3)
		if res != null:
			verts.append(int(res.get("vertex_count", 0)) if res is Dictionary else 0)
	out["mesh_request_us"] = _stats(req_us)
	out["mesh_build_us"] = _stats(build_us)
	out["sections_meshed"] = build_us.size()
	out["mesh_vertex_count"] = _stats(Array(verts))
	for c: Vector2i in cols:
		world._drop_column(c)
	var sp :=preload("res://mc_engine/internal/spawn_engine.gd")
	var pc := Vector2i(int(floor(pl.global_position.x)) >> 4, int(floor(pl.global_position.z)) >> 4) if pl != null and is_instance_valid(pl) else base
	var pcol = world._column_at(pc)
	var wts: Array = []
	var pys: Array = []
	var rls: Array = []
	for _i in range(200):
		var t4 := Time.get_ticks_usec()
		sp._table_weight_total(&"hostile")
		wts.append(Time.get_ticks_usec() - t4)
		if pcol != null:
			t4 = Time.get_ticks_usec()
			sp._pick_y(world, pcol, pc, _i & 15, (_i >> 4) & 15, 2)
			pys.append(Time.get_ticks_usec() - t4)
		t4 = Time.get_ticks_usec()
		_Rule.value(&"spawn_max_dist")
		rls.append(Time.get_ticks_usec() - t4)
	out["spawn_weight_total_us"] = _stats(wts)
	out["spawn_pick_y_us"] = _stats(pys)
	out["rule_read_us"] = _stats(rls)
	return out

func _stats(arr: Array) -> Dictionary:
	if arr.is_empty():
		return {"n": 0}
	var s: Array = arr.duplicate()
	s.sort()
	var n := s.size()
	var sum := 0
	for v: Variant in s:
		sum += int(v)
	return {
		"n": n, "total_ms": _r(sum / 1000.0, 2), "mean_us": _r(float(sum) / n, 0),
		"p50_us": _r(_p(s, 0.5), 0), "p95_us": _r(_p(s, 0.95), 0),
		"p99_us": _r(_p(s, 0.99), 0), "max_us": _r(float(s[n - 1]), 0),
	}

func _p(sorted: Array, q: float) -> float:
	var n := sorted.size()
	if n == 0:
		return 0.0
	var i := int(ceil(q * n)) - 1
	return float(sorted[clampi(i, 0, n - 1)])

func _stats_p(pa: PackedInt32Array) -> Dictionary:
	return _stats(Array(pa))

func _stats_p64(pa: PackedInt64Array) -> Dictionary:
	return _stats(Array(pa))

func _hist(arr: Array, edges_us: Array) -> Dictionary:
	var out := {}
	var prev := -1
	for e: int in edges_us:
		var k := ("%d-%d" % [prev, e]) if prev >= 0 else ("<%d" % e)
		out[k] = 0
		prev = e
	out[">=%d" % prev] = 0
	for v: Variant in arr:
		var placed := false
		var lo := -1
		for e: int in edges_us:
			if int(v) < e:
				var k2 := ("%d-%d" % [lo, e]) if lo >= 0 else ("<%d" % e)
				out[k2] = int(out[k2]) + 1
				placed = true
				break
			lo = e
		if not placed:
			out[">=%d" % prev] = int(out[">=%d" % prev]) + 1
	return out

func _r(v: float, d: int) -> float:
	var m := pow(10.0, d)
	return roundf(v * m) / m

func _jobs_summary(src: Dictionary) -> Dictionary:
	var out := {}
	for k: String in KINDS:
		out[k] = _stats_p(src[k])
	return out

func j_kind_clear() -> void:
	for k: String in KINDS:
		j_kind[k] = PackedInt32Array()

func _summarize(unit: Dictionary) -> Dictionary:
	var n := s_frame.size()
	var frames: Array = Array(s_frame)
	var sched_all: Array = []
	var job_all: Array = []
	for k: String in KINDS:
		sched_all.append_array(Array(s_kind[k]))
		job_all.append_array(Array(j_kind[k]))
	var over167 := 0
	var over333 := 0
	var over50 := 0
	var attrib: Dictionary = {}
	for r: Dictionary in _over_rows:
		var fms: float = float(r["frame_ms"])
		if fms >= 50.0:
			over50 += 1
		if fms >= 33.3:
			over333 += 1
		over167 += 1
		var cause: String = String(r.get("cause", "?"))
		attrib[cause] = int(attrib.get(cause, 0)) + 1
	var worst: Array = _over_rows.duplicate()
	worst.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return float(a["frame_ms"]) > float(b["frame_ms"]))
	var jobs := {}
	for k: String in KINDS:
		var st := _stats_p(j_kind[k])
		var arr: Array = Array(j_kind[k])
		var over4 := 0
		for v: int in arr:
			if v > 4000:
				over4 += 1
		st["over_4ms"] = over4
		st["hist"] = _hist(arr, [250, 500, 1000, 2000, 4000, 8000, 12000])
		jobs[k] = st
	var sched_frames_with := 0
	var sched_over4 := 0
	for v: int in Array(s_sched):
		if v > 0:
			sched_frames_with += 1
		if v > 4000:
			sched_over4 += 1
	var ek: Dictionary = {}
	var ist: Dictionary = {"item": 0, "rest": 0, "dormant": 0, "active": 0, "xp_orb": 0}
	for ent in Mc.entities.all():
		if ent == null or not is_instance_valid(ent) or ent.def == null:
			continue
		var k := String(ent.def.kind)
		ek[k] = int(ek.get(k, 0)) + 1
		if ent.def.kind == &"item" or ent.def.kind == &"xp_orb":
			ist[String(ent.def.kind)] = int(ist[String(ent.def.kind)]) + 1
			if bool(ent.get("_item_resting")):
				ist["rest"] = int(ist["rest"]) + 1
			elif bool(ent.get("_item_dormant")):
				ist["dormant"] = int(ist["dormant"]) + 1
			else:
				ist["active"] = int(ist["active"]) + 1
	var record := {
		"frames": n,
		"wall_s": _r(_record_wall / 1000000.0, 2),
		"fps_effective": _r(float(n) / (_record_wall / 1000000.0), 1) if _record_wall > 0 else 0.0,
		"fps_from_p50": _r(1000.0 / (_p(frames, 0.5) / 1000.0), 1) if n > 0 else 0.0,
		"fps_from_p95": _r(1000.0 / (_p(frames, 0.95) / 1000.0), 1) if n > 0 else 0.0,
		"frame_ms": _ms_stats(frames),
		"delta_ms": _ms_stats(Array(s_delta)),
		"frame_hist": _hist(frames, [8333, 16667, 25000, 33333, 50000, 100000]),
		"over_budget": {
			"gt_16_7ms": over167,
			"gt_33_3ms": over333,
			"gt_50ms": over50,
			"pct": _r(100.0 * over167 / n, 1) if n > 0 else 0.0,
			"attribution": _sorted_dict(attrib),
		},
		"sched": {
			"per_frame": _ms_stats(Array(s_sched)),
			"frames_with_jobs": sched_frames_with,
			"frames_over_4ms": sched_over4,
			"max_job": _frame_max_job,
		},
		"jobs": jobs,
		"total_jobs_us": _stats(job_all),
		"physics": {
			"per_frame": _ms_stats(Array(s_phys)),
			"ticks": s_ai.size(),
			"ai_per_tick": _ms_stats(Array(s_ai)),
			"hud_per_tick": _ms_stats(Array(s_hud)),
			"pre_per_tick": _ms_stats(Array(s_pre)),
		},
		"render": {
			"draw_calls": _stats_p(s_draw),
			"primitives": _stats_p64(s_prims),
			"objects": _stats_p(s_objects),
			"time_process_ms": _ms_stats(Array(s_tproc)),
			"time_physics_process_ms": _ms_stats(Array(s_tphys)),
			"orphan_nodes_max": _orphan_max,
			"mem_static_mb_max": _r(_mem_max / 1048576.0, 1),
			"video_mem_mb_max": _r(_vmem_max / 1048576.0, 1),
		},
		"world": {
			"entities": _stats_p(s_entities),
			"columns": _stats_p(s_columns),
			"pending_jobs": _stats_p(s_pending),
			"entity_kinds": ek,
			"item_states": ist,
			"chunk_crossings": _crossings,
			"player_died": _died,
			"end_pos": [ _r(_walk_pos.x, 1), _r(_walk_pos.y, 1), _r(_walk_pos.z, 1)],
		},
		"worst_frames": worst.slice(0, 10),
	}
	var vi := Engine.get_version_info()
	var win := get_window()
	var res := {
		"meta": {
			"tool": "perf_probe", "tag": _tag, "mode": _mode, "seconds": _seconds, "warmup_s": _warmup,
			"seed": _seed, "slot": _slot, "radius": int(_entry.get("radius", -1)),
			"ready_radius": int(_entry.get("ready_radius", -1)),
			"godot": String(vi["string"]), "cpu": OS.get_processor_name(), "os": OS.get_name(),
			"vsync_mode": int(DisplayServer.window_get_vsync_mode()),
			"window": [win.size.x, win.size.y],
			"physics_tps": int(Engine.physics_ticks_per_second),
			"max_fps": int(Engine.max_fps),
			"frame_budget_usec": int(Mc.game._scheduler.budget_usec),
			"date": Time.get_datetime_string_from_system(),
		},
		"entry": _entry,
		"record": record,
		"offline_unit": unit,
	}
	return res

func _ms_stats(arr: Array) -> Dictionary:
	if arr.is_empty():
		return {"n": 0}
	var s: Array = arr.duplicate()
	s.sort()
	var n := s.size()
	var sum := 0
	for v: Variant in s:
		sum += int(v)
	return {
		"n": n, "mean": _r(sum / 1000.0 / n, 2), "p50": _r(_p(s, 0.5) / 1000.0, 2),
		"p95": _r(_p(s, 0.95) / 1000.0, 2), "p99": _r(_p(s, 0.99) / 1000.0, 2),
		"max": _r(float(s[n - 1]) / 1000.0, 2),
	}

func _sorted_dict(d: Dictionary) -> Dictionary:
	var keys: Array = d.keys()
	keys.sort_custom(func(a: Variant, b: Variant) -> bool: return int(d[a]) > int(d[b]))
	var out := {}
	for k: Variant in keys:
		out[String(k)] = d[k]
	return out

func _write(res: Dictionary) -> void:
	var dir := ProjectSettings.globalize_path("res://test-results")
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open("res://test-results/perf_probe_%s%s.json" % [_mode, _tag_suffix()], FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(res, "  "))
		f.close()
	var merged := {"walk": null, "stand": null}
	for m: String in ["walk", "stand"]:
		var p := "res://test-results/perf_probe_%s%s.json" % [m, _tag_suffix()]
		if FileAccess.file_exists(p):
			var txt := FileAccess.get_file_as_string(p)
			var j = JSON.parse_string(txt)
			merged[m] = j
	var f2 := FileAccess.open("res://test-results/perf_probe.json", FileAccess.WRITE)
	if f2 != null:
		f2.store_string(JSON.stringify({"generated": res["meta"]["date"], "tag": _tag, "walk": merged["walk"], "stand": merged["stand"]}, "  "))
		f2.close()
	var root := ProjectSettings.globalize_path("res://").path_join("..")
	DirAccess.make_dir_recursive_absolute(root.path_join(".scratch/mc-engine"))
	var md := _render_md(merged)
	var ana := root.path_join(".scratch/mc-engine/perf-desktop-analysis.md")
	if FileAccess.file_exists(ana):
		md += "\n\n## 分析结论（perf-desktop-analysis.md）\n\n" + FileAccess.get_file_as_string(ana)
	var f3 := FileAccess.open(root.path_join(".scratch/mc-engine/perf-desktop.md"), FileAccess.WRITE)
	if f3 != null:
		f3.store_string(md)
		f3.close()
	else:
		push_warning("perf_probe: 无法写 .scratch/mc-engine/perf-desktop.md")
	var r: Dictionary = res["record"]
	print("perf_probe[%s%s]: frames=%d fps_eff=%.1f frame p50/p95/p99/max=%.2f/%.2f/%.2f/%.2f ms over16.7=%d (%.1f%%) draw p50/p95=%d/%d prims p50=%d" % [
		_mode, _tag_suffix(), int(r["frames"]), float(r["fps_effective"]),
		float(r["frame_ms"]["p50"]), float(r["frame_ms"]["p95"]), float(r["frame_ms"]["p99"]), float(r["frame_ms"]["max"]),
		int(r["over_budget"]["gt_16_7ms"]), float(r["over_budget"]["pct"]),
		int(r["render"]["draw_calls"].get("p50_us", 0)), int(r["render"]["draw_calls"].get("p95_us", 0)),
		int(r["render"]["primitives"].get("p50_us", 0))])
	get_tree().quit(0)

func _tag_suffix() -> String:
	return "_" + _tag if _tag != "" else ""

func _render_md(merged: Dictionary) -> String:
	var w: Variant = merged.get("walk")
	var st: Variant = merged.get("stand")
	var lines: Array[String] = []
	lines.append("# R2-03 桌面帧剖析（perf_probe，自动生成）")
	var date := ""
	if w != null:
		date = String(w["meta"]["date"])
	elif st != null:
		date = String(st["meta"]["date"])
	lines.append("")
	lines.append("- 生成：%s；Godot 窗口（非 headless）、vsync=%s、%s×%s、物理 %s tps、视距半径 R=%s（桌面缺省）、seed %s / slot %s" % [
		date, _m(w, st, "vsync_mode"), _m(w, st, "window", 0), _m(w, st, "window", 1),
		_m(w, st, "physics_tps"), _m(w, st, "radius"), _m(w, st, "seed"), _m(w, st, "slot")])
	lines.append("- 口径：进场后预热 %s s 再录；走动 = 玩家 teleport 前进 4.317 m/s（流式持续触发）；站立 = 不动。帧间隔 = process_frame 墙钟差；超预算帧 = > 16.7 ms。" % _m(w, st, "warmup_s"))
	lines.append("- 数据：`godot/test-results/perf_probe.json`（walk + stand 两段）；复跑 `Godot --path godot res://tools/perf_probe.tscn -- --mode=walk --seconds=60` / `--mode=stand --seconds=30`。")
	lines.append("")
	lines.append("## 1. 帧与超预算")
	lines.append("")
	lines.append("| 指标 | 走动 | 站立 |")
	lines.append("|---|---|---|")
	_row(lines, "录制帧数 / 时长 (s)", _f(w, "record.frames") + " / " + _f(w, "record.wall_s"), _f(st, "record.frames") + " / " + _f(st, "record.wall_s"))
	_row(lines, "有效 fps（帧数/墙钟）", _f(w, "record.fps_effective"), _f(st, "record.fps_effective"))
	_row(lines, "帧间隔 p50 / p95 (ms)", _ms4(w, "record.frame_ms", "p50", "p95"), _ms4(st, "record.frame_ms", "p50", "p95"))
	_row(lines, "帧间隔 p99 / max (ms)", _ms4(w, "record.frame_ms", "p99", "max"), _ms4(st, "record.frame_ms", "p99", "max"))
	_row(lines, "帧直方图 (ms)", _f(w, "record.frame_hist"), _f(st, "record.frame_hist"))
	_row(lines, "> 16.7 ms 帧数（占比）", _over(w), _over(st))
	_row(lines, "> 33.3 / > 50 ms 帧数", _over2(w), _over2(st))
	_row(lines, "超预算归因 Top 3", _top3(w), _top3(st))
	_row(lines, "进场 wall / 帧 / 超预算帧", _entry_s(w), _entry_s(st))
	lines.append("")
	lines.append("## 2. 帧调度器 job（每 job µs）")
	lines.append("")
	lines.append("| job 类型 | 走动 n | 走动 p50 / p95 / max (ms) | 走动 > 4 ms | 站立 n | 站立 p50 / p95 / max (ms) | 站立 > 4 ms |")
	lines.append("|---|---|---|---|---|---|---|")
	for k: String in KINDS:
		lines.append("| %s | %s | %s | %s | %s | %s | %s |" % [k,
			_f(w, "record.jobs." + k + ".n", "0"), _job3(w, k), _f(w, "record.jobs." + k + ".over_4ms", "0"),
			_f(st, "record.jobs." + k + ".n", "0"), _job3(st, k), _f(st, "record.jobs." + k + ".over_4ms", "0")])
	lines.append("")
	_row(lines, "调度器每帧合计 p50 / p95 / max (ms)", _ms3(w, "record.sched.per_frame"), _ms3(st, "record.sched.per_frame"))
	_row(lines, "有 job 的帧 / 超 4 ms 的帧", _f(w, "record.sched.frames_with_jobs") + " / " + _f(w, "record.sched.frames_over_4ms"), _f(st, "record.sched.frames_with_jobs") + " / " + _f(st, "record.sched.frames_over_4ms"))
	_row(lines, "最大单 job (ms @ key)", _maxjob(w), _maxjob(st))
	_row(lines, "排队积压 pending p50 / p95 / max", _p3(w, "record.world.pending_jobs"), _p3(st, "record.world.pending_jobs"))
	lines.append("")
	lines.append("## 3. 物理相（每物理帧 / 每 tick）")
	lines.append("")
	lines.append("| 指标 | 走动 | 站立 |")
	lines.append("|---|---|---|")
	_row(lines, "物理相每帧 p50 / p95 / max (ms)", _ms3(w, "record.physics.per_frame"), _ms3(st, "record.physics.per_frame"))
	_row(lines, "实体 AI tick p50 / p95 / max (ms)", _ms3(w, "record.physics.ai_per_tick"), _ms3(st, "record.physics.ai_per_tick"))
	_row(lines, "HUD tick p50 / p95 / max (ms)", _ms3(w, "record.physics.hud_per_tick"), _ms3(st, "record.physics.hud_per_tick"))
	_row(lines, "刻前（时钟+刷怪+玩家）p50 / p95 / max (ms)", _ms3(w, "record.physics.pre_per_tick"), _ms3(st, "record.physics.pre_per_tick"))
	_row(lines, "实体数 p50 / max", _p3(w, "record.world.entities", "p50_us", "max_us"), _p3(st, "record.world.entities", "p50_us", "max_us"))
	_row(lines, "已加载列 p50 / max", _p3(w, "record.world.columns", "p50_us", "max_us"), _p3(st, "record.world.columns", "p50_us", "max_us"))
	_row(lines, "跨区块次数 / 玩家死亡", _f(w, "record.world.chunk_crossings", "0") + " / " + _f(w, "record.world.player_died"), _f(st, "record.world.chunk_crossings", "0") + " / " + _f(st, "record.world.player_died"))
	lines.append("")
	lines.append("## 4. Godot 监视器")
	lines.append("")
	lines.append("| 指标 | 走动 | 站立 |")
	lines.append("|---|---|---|")
	_row(lines, "draw calls p50 / p95 / max", _p3(w, "record.render.draw_calls"), _p3(st, "record.render.draw_calls"))
	_row(lines, "图元 p50 / p95 / max", _p3(w, "record.render.primitives"), _p3(st, "record.render.primitives"))
	_row(lines, "场景对象 p50 / max", _p3(w, "record.render.objects", "p50_us", "max_us"), _p3(st, "record.render.objects", "p50_us", "max_us"))
	_row(lines, "TIME_PROCESS p50 / p95 / max (ms)", _ms3(w, "record.render.time_process_ms"), _ms3(st, "record.render.time_process_ms"))
	_row(lines, "TIME_PHYSICS_PROCESS p50 / p95 / max (ms)", _ms3(w, "record.render.time_physics_process_ms"), _ms3(st, "record.render.time_physics_process_ms"))
	_row(lines, "孤儿节点 max / 静态内存 max (MB)", _f(w, "record.render.orphan_nodes_max") + " / " + _f(w, "record.render.mem_static_mb_max"), _f(st, "record.render.orphan_nodes_max") + " / " + _f(st, "record.render.mem_static_mb_max"))
	lines.append("")
	lines.append("## 5. 离线单件探针（µs；视野外 3×3 列，录制后跑）")
	lines.append("")
	lines.append("| 项 | 走动跑 | 站立跑 |")
	lines.append("|---|---|---|")
	for u: String in ["gen_us", "sky_apply_us", "sky_spread_us", "block_apply_us", "mesh_request_us", "mesh_build_us",
			"spawn_weight_total_us", "spawn_pick_y_us", "rule_read_us"]:
		_row(lines, u, _unit(w, u), _unit(st, u))
	_row(lines, "非空区段数 / 网格顶点 p50", _f(w, "offline_unit.sections_meshed") + " / " + _f(w, "offline_unit.mesh_vertex_count.p50_us"), _f(st, "offline_unit.sections_meshed") + " / " + _f(st, "offline_unit.mesh_vertex_count.p50_us"))
	lines.append("")
	lines.append("## 6. 最差 10 帧（走动）")
	lines.append("")
	if w != null:
		lines.append("| t (s) | 帧 (ms) | 调度 (ms) | 物理 (ms) | AI (ms) | HUD (ms) | gen / mesh / light / relight / unload / other (ms) | pending | 归因 | 本帧 job Top |")
		lines.append("|---|---|---|---|---|---|---|---|---|---|")
		for r: Variant in w["record"]["worst_frames"]:
			var rd: Dictionary = r
			var jl := ""
			for j: Variant in rd.get("jobs", []):
				var jd: Dictionary = j
				jl += "%s %.1f; " % [jd["key"], float(jd["us"]) / 1000.0]
			lines.append("| %s | %s | %s | %s | %s | %s | %s / %s / %s / %s / %s / %s | %s | %s | %s |" % [
				rd["t"], rd["frame_ms"], rd["sched_ms"], rd["phys_ms"], rd["ai_ms"], rd["hud_ms"],
				rd["gen_ms"], rd["mesh_ms"], rd["light_ms"], rd["relight_ms"], rd["unload_ms"], rd["other_ms"],
				rd["pending"], rd.get("cause", ""), jl])
	else:
		lines.append("（无走动数据）")
	lines.append("")
	return "\n".join(lines)

func _row(lines: Array[String], name: String, a: String, b: String) -> void:
	lines.append("| %s | %s | %s |" % [name, a, b])

func _gv(d: Variant, path: String, def: Variant = "–") -> Variant:
	var cur: Variant = d
	for part: String in path.split("."):
		if cur == null or not (cur is Dictionary) or not (cur as Dictionary).has(part):
			return def
		cur = (cur as Dictionary)[part]
	return cur

func _f(d: Variant, path: String, def: Variant = "–") -> String:
	var v: Variant = _gv(d, path, def)
	return str(v) if v != null else "–"

func _m(w: Variant, st: Variant, key: String, idx: int = -1) -> String:
	var d: Variant = w if w != null else st
	var v: Variant = _gv(d, "meta." + key, "–")
	if idx >= 0 and v is Array:
		return str(v[idx])
	return str(v)

func _ms4(d: Variant, path: String, a: String, b: String) -> String:
	return "%s / %s" % [_f(d, path + "." + a), _f(d, path + "." + b)]

func _ms3(d: Variant, path: String) -> String:
	return "%s / %s / %s" % [_f(d, path + ".p50"), _f(d, path + ".p95"), _f(d, path + ".max")]

func _p3(d: Variant, path: String, a: String = "p50_us", b: String = "p95_us", c: String = "max_us") -> String:
	return "%s / %s / %s" % [_f(d, path + "." + a), _f(d, path + "." + b), _f(d, path + "." + c)]

func _job3(d: Variant, k: String) -> String:
	return "%s / %s / %s" % [_f(d, "record.jobs." + k + ".p50_us"), _f(d, "record.jobs." + k + ".p95_us"), _f(d, "record.jobs." + k + ".max_us")]

func _over(d: Variant) -> String:
	return "%s（%s%%）" % [_f(d, "record.over_budget.gt_16_7ms", "0"), _f(d, "record.over_budget.pct", "0")]

func _over2(d: Variant) -> String:
	return "%s / %s" % [_f(d, "record.over_budget.gt_33_3ms", "0"), _f(d, "record.over_budget.gt_50ms", "0")]

func _top3(d: Variant) -> String:
	if d == null:
		return "–"
	var at: Variant = _gv(d, "record.over_budget.attribution", {})
	if not (at is Dictionary):
		return "–"
	var parts: Array[String] = []
	var i := 0
	for k: Variant in (at as Dictionary).keys():
		parts.append("%s ×%d" % [k, int(at[k])])
		i += 1
		if i >= 3:
			break
	return "; ".join(parts) if not parts.is_empty() else "无超预算帧"

func _entry_s(d: Variant) -> String:
	return "%s s / %s / %s" % [_f(d, "entry.wall_s"), _f(d, "entry.frames"), _f(d, "entry.over_budget_frames")]

func _maxjob(d: Variant) -> String:
	var mj: Variant = _gv(d, "record.sched.max_job", null)
	if mj is Dictionary and (mj as Dictionary).has("us"):
		return "%s @ %s" % [_r(float(mj["us"]) / 1000.0, 2), mj["key"]]
	return "–"

func _unit(d: Variant, u: String) -> String:
	var s: Variant = _gv(d, "offline_unit." + u, null)
	if s is Dictionary and (s as Dictionary).has("n") and int(s["n"]) > 0:
		return "n=%s p50 %s / p95 %s / max %s" % [s["n"], s["p50_us"], s["p95_us"], s["max_us"]]
	if s is float or s is int:
		return str(s)
	return "–"
