extends Node

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")
const LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _CustomMesher := preload("res://mc_engine/internal/custom_mesher.gd")
const _CollisionBuilder := preload("res://mc_engine/internal/collision_builder.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _StructureEngine := preload("res://mc_engine/internal/structure_engine.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _SaveStatus := preload("res://mc_engine/internal/save_status.gd")
const _BiomeBlend := preload("res://mc_engine/internal/biome_blend.gd")

const _MAX_INFLIGHT := 16
const _ASYNC_BACKLOG := 8
const _FACE_CELLS := 16 * 16
const _TOP_PLANE_OFF := 15 * 16 * 16

var _world = null
var _sched = null
var _center := Vector2i.ZERO
var _has_center: bool = false
var _radius: int = 0

var _views: Dictionary = {}

var _gen_frame: Dictionary = {}

var _ready_frames: Dictionary = {}

var _pending_secs: Dictionary = {}

var _nlit_retried: Dictionary = {}

var _unload_hold: Dictionary = {}

var _executor: Callable = Callable()

var frozen: bool = false

var _mesh_tasks: Array = []
var _mesh_ver: Dictionary = {}

const HANDLED := "__mc_bridge_handled__"

const _TINT_CHANNELS: Array[StringName] = [&"grass", &"foliage", &"water"]

func attach(world, scheduler) -> void:
	_world = world
	_sched = scheduler

func relayer() -> void:
	if _world == null:
		return
	var radius: int = _radius
	teardown()
	if _sched != null:
		_sched.clear()
	if _world._bridge != null:
		_world._bridge.cancel_all()
	for c: Vector2i in _world._columns.keys():
		var col = _world._column_at(c)
		if col == null:
			continue
		if col.state == Column._GENERATED:
			_gen_commit(c, col, false)
		elif col.state > Column._GENERATED:
			col.state = Column._LIT
			_gen_commit_after_sky(c, col, false)
	_radius = radius
	var player: Variant = Mc.game.player if Mc.game != null else null
	if player != null and is_instance_valid(player):
		recenter((player as Node3D).global_position, _radius)

func set_executor(cb: Callable) -> void:
	_executor = cb

func _run_executor(kind: String, req: Dictionary):
	var bridge = _world._bridge
	if bridge != null and bridge.enabled:
		return bridge.exec(kind, req)
	if _executor.is_valid():
		return _executor.call(kind, req)
	return null

func teardown() -> void:
	var tasks: Array = _mesh_tasks
	_mesh_tasks = []
	for task: Dictionary in tasks:
		WorkerThreadPool.wait_for_task_completion(int(task["tid"]))
	_mesh_ver.clear()
	for c in _views.values():
		if is_instance_valid(c):
			c.free()
	_views.clear()
	_gen_frame.clear()
	_ready_frames.clear()
	_pending_secs.clear()
	ChunkView.clear_pending()
	_nlit_retried.clear()
	_unload_hold.clear()
	_has_center = false

func _exit_tree() -> void:
	for task: Dictionary in _mesh_tasks:
		WorkerThreadPool.wait_for_task_completion(int(task["tid"]))
	_mesh_tasks.clear()

func recenter(pos: Vector3, radius: int) -> void:
	_radius = radius
	var moved := not _has_center or _center != WorldTopology.chunk_of(WorldTopology.floor_pos(pos))
	_center = WorldTopology.chunk_of(WorldTopology.floor_pos(pos))
	_has_center = true
	if moved and _sched != null:
		_drop_far_gen(radius + 2)
	for r in range(radius + 2):
		for cell in _ring(r):
			var a: Vector2i = _center + cell
			if not _world.is_loaded(a):
				var key := "gen:%d,%d" % [a.x, a.y]
				_sched.push(_sched._LANE_STREAM, key, _do_gen.bind(a.x, a.y), r)

func _drop_far_gen(lim: int) -> void:
	for key_v: Variant in _sched._queued.keys():
		var key := String(key_v)
		if not key.begins_with("gen:"):
			continue
		var parts := key.trim_prefix("gen:").split(",")
		if parts.size() != 2:
			continue
		if maxi(absi(int(parts[0]) - _center.x), absi(int(parts[1]) - _center.y)) > lim:
			_sched.cancel(key)

func _process(_delta: float) -> void:
	if frozen:
		return
	_drain_mesh_tasks()
	ChunkView.lut_flush()
	if not _has_center or _sched == null:
		return
	var lim: int = _radius + 2
	var pushed: int = 0
	var now: int = Mc.clock.tick_count
	for c: Vector2i in _world._columns.keys():
		if pushed >= 4:
			break
		if maxi(absi(c.x - _center.x), absi(c.y - _center.y)) > lim and not _on_hold(c, now):
			var key := "unload:%d,%d" % [c.x, c.y]
			_sched.push(_sched._LANE_EDIT, key, _do_unload.bind(c.x, c.y))
			pushed += 1

func _on_hold(c: Vector2i, now: int) -> bool:
	return int(_unload_hold.get(c, -1)) > now

func _drain_mesh_tasks() -> void:
	if _mesh_tasks.is_empty():
		return
	var pending: Array = _mesh_tasks
	_mesh_tasks = []
	var committed := 0
	for task: Dictionary in pending:
		var tid: int = int(task["tid"])
		if not WorkerThreadPool.is_task_completed(tid) or committed >= 4:
			_mesh_tasks.append(task)
			continue
		WorkerThreadPool.wait_for_task_completion(tid)
		var c: Vector2i = task["c"]
		var sy: int = int(task["sy"])
		var k := Vector3i(c.x, c.y, sy)
		if int(_mesh_ver.get(k, -1)) != int(task["ver"]):
			continue
		var slot: Dictionary = task["slot"]
		_mesh_commit_ready(c, sy, slot.get("res"))
		committed += 1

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

func _do_gen(cx: int, cz: int) -> Variant:
	var c := Vector2i(cx, cz)
	if _world._columns.has(c):
		var loaded = _world._column_at(c)
		if loaded != null and loaded.state == Column._LOADING:
			_gen_commit(c, loaded, false)
		return null
	var req := _gen_request(cx, cz)
	var col = _run_executor("gen", req)
	if col == HANDLED:
		return null
	if col == null:
		if Mc.get("save") != null:
			col = Mc.save._restore_column(cx, cz, _world.current_layer())
			if col != null:
				_world._put_column(c, col)
				_gen_commit(c, col, false)
				return null
		return _settle(_gen_resume(_world._gen_chunk(cx, cz, _slice_yield)))
	_gen_commit(c, col)
	return null

func _settle(cont: Variant) -> Variant:
	while cont is Callable and not _FrameScheduler.is_running():
		cont = (cont as Callable).call()
	return cont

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

func _slice_yield() -> bool:
	return _FrameScheduler.should_yield()

func _commit_step(c: Vector2i, col, st) -> Variant:
	if _world._column_at(c) != col:
		return null
	if LightEngine.sky_apply_step(st, true):
		return _commit_step.bind(c, col, st)
	_gen_commit_after_sky(c, col)
	return null

func _gen_request(cx: int, cz: int) -> Dictionary:
	var gens: Array = []
	for e in _world._sorted_generators():
		var scp: Script = e[0].get_script()
		gens.append(scp.resource_path if scp != null else "")
	return {"seed": _world.seed, "cx": cx, "cz": cz, "gens": gens}

func _gen_commit(c: Vector2i, col, generated := true) -> void:
	LightEngine.sky_apply(col)
	_gen_commit_after_sky(c, col, generated)

func _gen_commit_after_sky(c: Vector2i, col, generated := true) -> void:
	ChunkView.mark_pending(c, true)
	if generated:
		_SpawnEngine.on_column_generated(_world, col, c)
		_StructureEngine.on_column_generated(_world, c)
	col.state = Column._LIT
	var root = _world._chunk_root
	if root != null:
		var view := ChunkView.new()
		view.setup(c.x, c.y, _radius)
		root.add_child(view)
		_views[c] = view
	_gen_frame[c] = _sched.stats.frames
	for cand: Vector2i in [c, c + Vector2i(1, 0), c + Vector2i(-1, 0), c + Vector2i(0, 1), c + Vector2i(0, -1)]:
		_push_mesh_jobs(cand)
		_rearm_light(cand)

func _rearm_light(c: Vector2i) -> void:
	if not _world._light_block.has(c):
		return
	if _sched._queued.has("light:%d,%d" % [c.x, c.y]):
		return
	var col = _world._column_at(c)
	if col == null or col.state < Column._LIT or not _neighbors_generated(c):
		return
	_sched.push(_sched._LANE_EDIT, "light:%d,%d" % [c.x, c.y], _light_job.bind(c.x, c.y))

func _push_mesh_jobs(c: Vector2i) -> void:
	var col = _world._column_at(c)
	if col == null or col.state < Column._LIT or col.state >= Column._MESHED:
		return
	if not _neighbors_generated(c):
		return
	var pri: int = maxi(absi(c.x - _center.x), absi(c.y - _center.y)) if _has_center else 0
	if not col.block_lit_done:
		col.block_lit_done = true
		_sched.push(_sched._LANE_STREAM, "light:pre:%d,%d" % [c.x, c.y], _prelight_job.bind(c.x, c.y), pri)
		return
	var sys: Array = []
	for sy in range(Column._SECTION_COUNT):
		if col.section_at(sy) != null:
			sys.append(sy)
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

func _prelight_job(cx: int, cz: int) -> Variant:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null or col.state < Column._LIT:
		return null
	return _settle(_prelight_step(LightEngine.sky_spread_new(_world, c)))

func _prelight_step(st) -> Variant:
	if LightEngine.sky_spread_step(_world, st, true):
		return _prelight_step.bind(st)
	return _prelight_block_step(LightEngine.block_apply_new(_world, st.c))

func _prelight_block_step(bst) -> Variant:
	if LightEngine.block_apply_step(_world, bst, true):
		return _prelight_block_step.bind(bst)
	_push_mesh_jobs(bst.c)
	return null

func _bump_ver(c: Vector2i, sy: int) -> int:
	var k := Vector3i(c.x, c.y, sy)
	var v: int = int(_mesh_ver.get(k, 0)) + 1
	_mesh_ver[k] = v
	return v

func _can_async_mesh(col, has_custom: bool) -> bool:
	if has_custom or OS.has_feature("web"):
		return false
	if not _FrameScheduler.is_running():
		return false
	var bridge = _world._bridge
	if bridge != null and bridge.enabled:
		return false
	if _executor.is_valid():
		return false
	if col.state >= Column._READY and (_sched == null or _sched.pending() < _ASYNC_BACKLOG):
		return false
	return true

func _mesh_job(cx: int, cz: int, sy: int) -> Variant:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		_pending_secs.erase(c)
		return null
	if col.state < Column._LIT or not _neighbors_generated(c):
		if _pending_secs.has(c):
			col.state = Column._LIT
		return null
	var ver := _bump_ver(c, sy)
	var sec = col.section_at(sy)
	if sec == null:
		_mesh_commit(c, sy, null)
		return null
	var req: Dictionary = _mesh_request(c, sy)
	var has_custom: bool = bool(req.get("_has_custom", false))
	if _can_async_mesh(col, has_custom):
		if _mesh_tasks.size() >= _MAX_INFLIGHT:
			_drain_mesh_tasks()
		if _mesh_tasks.size() < _MAX_INFLIGHT:
			_dispatch_mesh_worker(c, sy, ver, sec, req)
			return null
		return _mesh_job.bind(cx, cz, sy)
	var res = _run_executor("mesh", req)
	if res == HANDLED:
		return null
	if res == null:
		var mopts: Dictionary = {"atlas_grid": req["atlas_grid"]}
		for k: Variant in [&"tint_face", &"fluid", &"fluid_border", &"partial"]:
			if req.has(k):
				mopts[k] = req[k]
		res = Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
			req["cell"], req["sky"], req["block"], req["border"],
			req["sky_border"], req["block_border"], req["cross"], mopts)
		if res is Dictionary:
			(res as Dictionary)["solid_pal"] = req["solid"]
			(res as Dictionary)["_lb"] = [req["sky_border"], req["block_border"]]
			(res as Dictionary)["_has_custom"] = has_custom
	_mesh_commit(c, sy, res)
	return null

func _dispatch_mesh_worker(c: Vector2i, sy: int, ver: int, sec, req: Dictionary) -> void:
	Mesher._init_tables()
	var alpha := _CustomMesher.alpha_map()
	var pn: int = sec.pal.size()
	var pal_alpha := PackedFloat32Array()
	pal_alpha.resize(pn)
	var hit_solid := false
	var hit_decor := false
	if not alpha.is_empty():
		for i in range(1, pn):
			var s: McBlockState = sec.pal[i]
			if s.def_id == &"" or not alpha.has(s.def_id):
				continue
			pal_alpha[i] = float(alpha[s.def_id])
			var d := s.def()
			if d != null and (d.render_kind == &"box" or (d.render_kind == &"cube" and not d.is_fluid)):
				hit_solid = true
			else:
				hit_decor = true
	var sub_boxes := _CustomMesher.sub_collision_boxes(sec)
	var tint := _section_biome_tint(c, sy) if _tint_possible(req) else {}
	var raw_ids: PackedByteArray = sec.ids.duplicate()
	var vox: PackedByteArray = raw_ids if req["vox"] == sec.ids else (req["vox"] as PackedByteArray).duplicate()
	var sky: PackedByteArray = sec.sky.duplicate()
	var blk: PackedByteArray = sec.block_light.duplicate()
	var op: PackedByteArray = req["opaque"]
	var sol: PackedByteArray = req["solid"]
	var p_tint: PackedByteArray = req["tint"]
	var p_cell: Array = req["cell"]
	var border: Array = req["border"]
	var sky_b: Array = req["sky_border"]
	var blk_b: Array = req["block_border"]
	var cross: PackedByteArray = req["cross"]
	var mopts: Dictionary = {
		"atlas_grid": req["atlas_grid"],
		"tint_face": req["tint_face"],
		"fluid": req["fluid"],
		"fluid_border": req["fluid_border"],
		"partial": req["partial"],
	}
	var slot := {"res": null}
	var tid: int = WorkerThreadPool.add_task(func() -> void:
		var res: Dictionary = Mesher.build(vox, op, sol, p_tint, p_cell, sky, blk, border, sky_b, blk_b, cross, mopts)
		var sp: Dictionary = _CustomMesher.split_translucent_pal(raw_ids, pal_alpha, hit_decor, hit_solid, res["decor"], res["solid"])
		res["decor"] = sp["decor"]
		res["solid"] = sp["solid"]
		res["translucent"] = sp["translucent"]
		res["sub_boxes"] = sub_boxes
		if not tint.is_empty() and _has_tint(res):
			res["biome_tint"] = tint
		var nv_solid: int = ((res["solid"] as Array)[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
		if nv_solid > 0 or not sub_boxes.is_empty():
			res["collision_boxes"] = _CollisionBuilder.merge(_CollisionBuilder.solid_bitmap(raw_ids, sol))
		slot["res"] = res)
	_mesh_tasks.append({"tid": tid, "c": c, "sy": sy, "ver": ver, "slot": slot})

func _mesh_request(c: Vector2i, sy: int) -> Dictionary:
	var sec = _world._column_at(c).section_at(sy)
	var lb := _build_light_border(c, sy)
	var atlas := _atlas_seam()
	var atlas_map: Dictionary = atlas["map"]
	var atlas_grid: int = int(atlas["grid"])
	var tf_meta: Variant = _world.block_material.get_meta(&"tint_face", null) \
		if _world.block_material.has_meta(&"tint_face") else null
	var tf_dict: Dictionary = tf_meta as Dictionary if tf_meta is Dictionary else {}
	var n: int = sec.pal.size()
	var opaque := PackedByteArray()
	opaque.resize(n)
	var solid := PackedByteArray()
	solid.resize(n)
	var tint := PackedByteArray()
	tint.resize(n)
	var cross := PackedByteArray()
	cross.resize(n)
	var fluid := PackedByteArray()
	fluid.resize(n)
	var partial := PackedByteArray()
	partial.resize(n)
	var custom_mask := PackedByteArray()
	custom_mask.resize(n)
	var cells: Array = []
	cells.resize(n)
	var tint_face: Array = []
	tint_face.resize(n)
	var fluid_defs: Array = []
	fluid_defs.resize(n)
	var zero_f6 := PackedInt32Array([0, 0, 0, 0, 0, 0])
	var empty_i32 := PackedInt32Array()
	var has_custom := false
	var has_fluid := false
	for i in range(n):
		cells[i] = empty_i32
		tint_face[i] = empty_i32
		fluid_defs[i] = &""
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := s.def()
		if d == null:
			d = Mc.blocks.get_def(s.def_id)
		var rk: StringName = d.render_kind
		var is_fl: bool = d.is_fluid
		var cube: bool = rk == &"cube" and not is_fl
		var box: bool = rk == &"box"
		opaque[i] = 3 if box else ((2 if not d.cull_self else 1) if cube else 0)
		solid[i] = 1 if (cube or box) else 0
		partial[i] = 1 if box else 0
		tint[i] = 1 if d.tint else 0
		cross[i] = 1 if rk == &"cross" else 0
		if is_fl:
			fluid[i] = 1
			fluid_defs[i] = s.def_id
			has_fluid = true
		if rk == &"custom":
			custom_mask[i] = 1
			has_custom = true
		var f6: Variant = tf_dict.get(s.def_id, null)
		tint_face[i] = f6 if (f6 is PackedInt32Array and (f6 as PackedInt32Array).size() == 6) else zero_f6
		cells[i] = Mesher.face_cells(s.def_id, rk == &"cross", atlas_map, atlas_grid, s)
	var vox: PackedByteArray = sec.ids
	if has_custom:
		vox = PackedByteArray()
		vox.resize(WorldTopology._CELLS)
		var sids: PackedByteArray = sec.ids
		for i in range(WorldTopology._CELLS):
			var id := sids[i]
			vox[i] = 0 if custom_mask[id] == 1 else id
	return {
		"cx": c.x, "cz": c.y, "sy": sy,
		"vox": vox, "sky": sec.sky, "block": sec.block_light,
		"opaque": opaque, "solid": solid,
		"tint": tint, "cell": cells,
		"cross": cross,
		"tint_face": tint_face,
		"fluid": fluid,
		"partial": partial,
		"fluid_border": _fluid_border_fast(c, sy, sec, fluid_defs, has_fluid),
		"atlas_grid": atlas_grid,
		"border": _build_border(c, sy),
		"sky_border": lb[0], "block_border": lb[1],
		"_has_custom": has_custom,
	}

func _mesh_vox(sec) -> PackedByteArray:
	var n: int = sec.pal.size()
	var mask := PackedByteArray()
	mask.resize(n)
	var any := false
	for i in range(n):
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := s.def()
		if d == null:
			d = Mc.blocks.get_def(s.def_id)
		if d.render_kind == &"custom":
			mask[i] = 1
			any = true
	if not any:
		return sec.ids
	var out := PackedByteArray()
	out.resize(WorldTopology._CELLS)
	var sids: PackedByteArray = sec.ids
	for i in range(WorldTopology._CELLS):
		var id := sids[i]
		out[i] = 0 if mask[id] == 1 else id
	return out

func _has_custom_cells(sec) -> bool:
	for s: McBlockState in sec.pal:
		if s.def_id == &"":
			continue
		var d := s.def()
		if d == null:
			d = Mc.blocks.get_def(s.def_id)
		if d.render_kind == &"custom":
			return true
	return false

func _mesh_augment(c: Vector2i, sy: int, sec, res: Dictionary) -> void:
	var split: Dictionary = _CustomMesher.split_translucent(sec, res["decor"], res["solid"])
	res["decor"] = split["decor"]
	res["solid"] = split["solid"]
	res["translucent"] = split["translucent"]
	var has_custom: bool = bool(res.get("_has_custom", false)) if res.has("_has_custom") else _has_custom_cells(sec)
	if has_custom:
		var atlas := _atlas_seam()
		var lb: Array = res.get("_lb") if res.has("_lb") else _build_light_border(c, sy)
		var custom: Dictionary = _CustomMesher.build_custom(sec, lb[0], lb[1], atlas["map"], int(atlas["grid"]))
		res["solid"] = _CustomMesher.merge_surface(res["solid"], custom["solid"])
		res["translucent"] = _CustomMesher.merge_surface(res["translucent"], custom["translucent"])
		res["faces"] = int(res.get("faces", 0)) + int(custom.get("faces", 0))
	res["sub_boxes"] = _CustomMesher.sub_collision_boxes(sec)

func _section_biome_tint(c: Vector2i, sy: int) -> Dictionary:
	var colors_v: Variant = _Rule.value(&"biome_colors")
	if not (colors_v is Dictionary) or (colors_v as Dictionary).is_empty():
		return {}
	var colors: Dictionary = colors_v
	var r := clampi(int(_Rule.value(&"biome_blend_radius")), 0, 4)
	var rgb_cache: Dictionary = {}
	var acc := PackedInt32Array([0, 0, 0, 0, 0, 0, 0, 0, 0])
	var cnt := PackedInt32Array([0, 0, 0])
	_BiomeBlend.for_window_cells(_world, c, sy, r, func(b: StringName) -> void:
		var e3: Variant = rgb_cache.get(b)
		if e3 == null:
			e3 = _biome_rgb3(colors, b)
			rgb_cache[b] = e3
		for ch in range(3):
			var cv: Variant = e3[ch]
			if cv is Array:
				var c3: Array = cv
				acc[ch * 3] += clampi(int(c3[0]), 0, 255)
				acc[ch * 3 + 1] += clampi(int(c3[1]), 0, 255)
				acc[ch * 3 + 2] += clampi(int(c3[2]), 0, 255)
				cnt[ch] += 1)
	var out: Dictionary = {}
	for ch in range(3):
		var a: int = ch * 3
		if cnt[ch] > 0:
			var inv := float(cnt[ch]) * float(255)
			out[_TINT_CHANNELS[ch]] = Color(float(acc[a]) / inv, float(acc[a + 1]) / inv, float(acc[a + 2]) / inv)
		else:
			out[_TINT_CHANNELS[ch]] = Color(0, 0, 0)
	return out

static func _biome_rgb3(colors: Dictionary, biome: StringName) -> Array:
	var ev: Variant = colors.get(biome)
	if ev == null:
		ev = colors.get(String(biome))
	if not (ev is Dictionary):
		return [null, null, null]
	var ed: Dictionary = ev
	var out: Array = [null, null, null]
	for idx in range(3):
		var ch: StringName = _TINT_CHANNELS[idx]
		var cv: Variant = ed.get(ch)
		if cv == null:
			cv = ed.get(String(ch))
		if cv is Array and (cv as Array).size() >= 3:
			out[idx] = cv
	return out

static func _tint_possible(req: Dictionary) -> bool:
	for f6: Variant in (req["tint_face"] as Array):
		if f6 is PackedInt32Array:
			for kind: int in (f6 as PackedInt32Array):
				if kind > 0 and kind < 4:
					return true
	return false

static func _has_tint(res: Dictionary) -> bool:
	for name: String in ["solid", "decor", "translucent"]:
		var surf: Variant = res.get(name, null)
		if not (surf is Array) or (surf as Array).size() <= Mesh.ARRAY_COLOR \
				or not (surf[Mesh.ARRAY_COLOR] is PackedColorArray):
			continue
		for col: Color in (surf[Mesh.ARRAY_COLOR] as PackedColorArray):
			if col.a > 0 and col.a < 0.5:
				return true
	return false

func _has_biome_cells(col) -> bool:
	for b: int in col.biomes:
		if b != 0:
			return true
	return false

func _fill_light_face_x(c: Vector2i, sy: int, lx: int, sky_out: PackedByteArray, blk_out: PackedByteArray) -> void:
	var col = _world._column_at(c)
	if col == null:
		sky_out.fill(LightEngine.MAX_LEVEL)
		return
	var sec = col.section_at(sy)
	if sec == null:
		var hm: PackedInt32Array = col.heightmap
		var wy_base: int = sy * 16 + WorldTopology._MIN_Y
		for v in range(16):
			var wy: int = wy_base + v
			var row: int = 16 * v
			for u in range(16):
				if wy >= hm[lx + 16 * u]:
					sky_out[row + u] = LightEngine.MAX_LEVEL
		return
	var nsky: PackedByteArray = sec.sky
	var nblk: PackedByteArray = sec.block_light
	for v in range(16):
		var row: int = 16 * v
		var s_base: int = lx + 16 * 16 * v
		for u in range(16):
			var si: int = s_base + 16 * u
			sky_out[row + u] = nsky[si]
			blk_out[row + u] = nblk[si]

func _fill_light_face_z(c: Vector2i, sy: int, lz: int, sky_out: PackedByteArray, blk_out: PackedByteArray) -> void:
	var col = _world._column_at(c)
	if col == null:
		sky_out.fill(LightEngine.MAX_LEVEL)
		return
	var sec = col.section_at(sy)
	if sec == null:
		var hm: PackedInt32Array = col.heightmap
		var wy_base: int = sy * 16 + WorldTopology._MIN_Y
		var h_row: int = 16 * lz
		for v in range(16):
			var wy: int = wy_base + v
			var row: int = 16 * v
			for u in range(16):
				if wy >= hm[u + h_row]:
					sky_out[row + u] = LightEngine.MAX_LEVEL
		return
	var nsky: PackedByteArray = sec.sky
	var nblk: PackedByteArray = sec.block_light
	var z_off: int = 16 * lz
	for v in range(16):
		var row: int = 16 * v
		var s_base: int = z_off + 16 * 16 * v
		for u in range(16):
			var si: int = s_base + u
			sky_out[row + u] = nsky[si]
			blk_out[row + u] = nblk[si]

func _fill_light_face_y(col, nsy: int, ly: int) -> Array:
	var sky_out := PackedByteArray()
	var blk_out := PackedByteArray()
	if nsy < 0:
		sky_out.resize(_FACE_CELLS)
		blk_out.resize(_FACE_CELLS)
		return [sky_out, blk_out]
	if nsy >= Column._SECTION_COUNT or col == null:
		sky_out.resize(_FACE_CELLS)
		sky_out.fill(LightEngine.MAX_LEVEL)
		blk_out.resize(_FACE_CELLS)
		return [sky_out, blk_out]
	var sec = col.section_at(nsy)
	if sec == null:
		sky_out.resize(_FACE_CELLS)
		blk_out.resize(_FACE_CELLS)
		var hm: PackedInt32Array = col.heightmap
		var wy: int = nsy * 16 + ly + WorldTopology._MIN_Y
		for i in range(_FACE_CELLS):
			if wy >= hm[i]:
				sky_out[i] = LightEngine.MAX_LEVEL
		return [sky_out, blk_out]
	var off: int = 0 if ly == 0 else _TOP_PLANE_OFF
	return [sec.sky.slice(off, off + _FACE_CELLS), sec.block_light.slice(off, off + _FACE_CELLS)]

func _build_light_border(c: Vector2i, sy: int) -> Array:
	var s0 := PackedByteArray()
	s0.resize(_FACE_CELLS)
	var b0 := PackedByteArray()
	b0.resize(_FACE_CELLS)
	_fill_light_face_x(Vector2i(c.x + 1, c.y), sy, 0, s0, b0)
	var s1 := PackedByteArray()
	s1.resize(_FACE_CELLS)
	var b1 := PackedByteArray()
	b1.resize(_FACE_CELLS)
	_fill_light_face_x(Vector2i(c.x - 1, c.y), sy, 15, s1, b1)
	var own = _world._column_at(c)
	var y_top := _fill_light_face_y(own, sy + 1, 0)
	var y_bot := _fill_light_face_y(own, sy - 1, 15)
	var s4 := PackedByteArray()
	s4.resize(_FACE_CELLS)
	var b4 := PackedByteArray()
	b4.resize(_FACE_CELLS)
	_fill_light_face_z(Vector2i(c.x, c.y + 1), sy, 0, s4, b4)
	var s5 := PackedByteArray()
	s5.resize(_FACE_CELLS)
	var b5 := PackedByteArray()
	b5.resize(_FACE_CELLS)
	_fill_light_face_z(Vector2i(c.x, c.y - 1), sy, 15, s5, b5)
	return [[s0, s1, y_top[0], y_bot[0], s4, s5], [b0, b1, y_top[1], y_bot[1], b4, b5]]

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

func _light_job(cx: int, cz: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		_world._light_cols.erase(c)
		_world._light_block.erase(c)
		return
	if col.state < Column._LIT or not _neighbors_generated(c):
		return
	var cols: Array = _world._light_cols.get(c, {}).keys()
	var need_block: bool = _world._light_block.has(c)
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

func _mesh_commit(c: Vector2i, sy: int, res) -> void:
	var col = _world._column_at(c)
	if col == null:
		return
	var sec = col.section_at(sy)
	if sec == null:
		var gv = _views.get(c)
		if gv != null and is_instance_valid(gv):
			gv.clear_section(sy)
	elif res != null:
		sec.dirty_mesh = false
		var view = _views.get(c)
		if view != null and is_instance_valid(view):
			if res is Dictionary:
				var rd: Dictionary = res
				rd["section"] = sec
				if not rd.has("solid_pal"):
					rd["solid_pal"] = _pal_table(sec, "solid")
				_mesh_augment(c, sy, sec, rd)
				if _has_tint(rd):
					var tint := _section_biome_tint(c, sy)
					if not tint.is_empty():
						rd["biome_tint"] = tint
			view.sync_section(sy, res, sy * 16 + WorldTopology._MIN_Y, _radius)
	_finish_section_commit(c, col, sy)

func _mesh_commit_ready(c: Vector2i, sy: int, res) -> void:
	var col = _world._column_at(c)
	if col == null:
		return
	var sec = col.section_at(sy)
	if sec == null:
		var gv = _views.get(c)
		if gv != null and is_instance_valid(gv):
			gv.clear_section(sy)
	elif res != null:
		sec.dirty_mesh = false
		var view = _views.get(c)
		if view != null and is_instance_valid(view):
			view.sync_section(sy, res, sy * 16 + WorldTopology._MIN_Y, _radius)
	_finish_section_commit(c, col, sy)

func _finish_section_commit(c: Vector2i, col, sy: int) -> void:
	if col.state >= Column._READY:
		return
	if col.state < Column._MESHED:
		col.state = Column._MESHED
	var pend: Dictionary = _pending_secs.get(c, {})
	pend.erase(sy)
	if pend.is_empty():
		_pending_secs.erase(c)
		col.state = Column._READY
		_notify_ready(c, col)
	else:
		_pending_secs[c] = pend

func _notify_ready(c: Vector2i, col) -> void:
	ChunkView.mark_pending(c, false)
	if _gen_frame.has(c):
		_ready_frames[c] = _sched.stats.frames - int(_gen_frame[c])
		_gen_frame.erase(c)
	_world._notify_ready(c)

func _do_unload(cx: int, cz: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col != null and col.modified and Mc.get("save") != null \
			and not Mc.save._on_unload(col, _world.current_layer()):
		_unload_hold[c] = Mc.clock.tick_count + _SaveStatus.retry_ticks()
		return
	_unload_hold.erase(c)
	for sy in range(Column._SECTION_COUNT):
		_bump_ver(c, sy)
	if col == null:
		return
	var view = _views.get(c)
	if view != null and is_instance_valid(view):
		view.free()
	_views.erase(c)
	_gen_frame.erase(c)
	_ready_frames.erase(c)
	if _world._bridge != null:
		_world._bridge.cancel_column(cx, cz)
	for sy in range(Column._SECTION_COUNT):
		_sched.cancel("mesh:%d,%d,%d" % [cx, cz, sy])
	_world._drop_column(c)

func _pal_opaque(sec) -> PackedByteArray:
	var n: int = sec.pal.size()
	var bytes := PackedByteArray()
	bytes.resize(n)
	for i in range(1, n):
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := s.def()
		if d == null:
			d = Mc.blocks.get_def(s.def_id)
		var cube: bool = d.render_kind == &"cube" and not d.is_fluid
		var box: bool = d.render_kind == &"box"
		bytes[i] = 3 if box else ((2 if not d.cull_self else 1) if cube else 0)
	return bytes

func _pal_table(sec, kind: String) -> Variant:
	if kind == "opaque":
		return _pal_opaque(sec)
	var n: int = sec.pal.size()
	var bytes := PackedByteArray()
	bytes.resize(n)
	var cells: Array = []
	cells.resize(n)
	var atlas := _atlas_seam() if kind == "cell" else {}
	var tf_meta: Variant = null
	if kind == "tint_face" and _world.block_material.has_meta(&"tint_face"):
		tf_meta = _world.block_material.get_meta(&"tint_face", null)
	for i in range(n):
		cells[i] = PackedInt32Array()
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := s.def()
		if d == null:
			d = Mc.blocks.get_def(s.def_id)
		var cube: bool = d.render_kind == &"cube" and not d.is_fluid
		var box: bool = d.render_kind == &"box"
		match kind:
			"solid":
				bytes[i] = 1 if (cube or box) else 0
			"partial":
				bytes[i] = 1 if box else 0
			"tint":
				bytes[i] = 1 if d.tint else 0
			"cross":
				bytes[i] = 1 if d.render_kind == &"cross" else 0
			"fluid":
				bytes[i] = 1 if d.is_fluid else 0
			"tint_face":
				var f6: Variant = (tf_meta as Dictionary).get(s.def_id, null) if tf_meta is Dictionary else null
				cells[i] = f6 if (f6 is PackedInt32Array and (f6 as PackedInt32Array).size() == 6) else PackedInt32Array([0, 0, 0, 0, 0, 0])
			"cell":
				cells[i] = Mesher.face_cells(s.def_id, d.render_kind == &"cross", atlas["map"], atlas["grid"], s)
	if kind == "cell" or kind == "tint_face":
		return cells
	return bytes

func _atlas_seam() -> Dictionary:
	var mat: ShaderMaterial = _world.block_material
	var map_v: Variant = mat.get_meta(&"atlas_map", null) if mat.has_meta(&"atlas_map") else null
	return {
		"map": map_v if map_v is Dictionary else {},
		"grid": int(mat.get_meta(&"atlas_grid", Mesher.ATLAS_GRID)) if mat.has_meta(&"atlas_grid") else Mesher.ATLAS_GRID,
	}

func _section_solid(sec) -> PackedByteArray:
	var tab := _pal_opaque(sec)
	var out := PackedByteArray()
	out.resize(WorldTopology._CELLS)
	var ids: PackedByteArray = sec.ids
	for i in range(WorldTopology._CELLS):
		out[i] = tab[ids[i]]
	return out

func _nb_section(c: Vector2i, sy: int):
	var col = _world._column_at(c)
	if col == null or col.state < Column._GENERATED:
		return null
	return col.section_at(sy)

func _fill_border_x(c: Vector2i, sy: int, lx: int) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(_FACE_CELLS)
	var sec = _nb_section(c, sy)
	if sec == null:
		return out
	var tab := _pal_opaque(sec)
	var ids: PackedByteArray = sec.ids
	for v in range(16):
		var row: int = 16 * v
		var base: int = lx + 16 * 16 * v
		for u in range(16):
			out[row + u] = tab[ids[base + 16 * u]]
	return out

func _fill_border_z(c: Vector2i, sy: int, lz: int) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(_FACE_CELLS)
	var sec = _nb_section(c, sy)
	if sec == null:
		return out
	var tab := _pal_opaque(sec)
	var ids: PackedByteArray = sec.ids
	var z_off: int = 16 * lz
	for v in range(16):
		var row: int = 16 * v
		var base: int = z_off + 16 * 16 * v
		for u in range(16):
			out[row + u] = tab[ids[base + u]]
	return out

func _fill_border_y(own, nsy: int, ly: int) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(_FACE_CELLS)
	var sec = own.section_at(nsy) if own != null else null
	if sec == null:
		return out
	var tab := _pal_opaque(sec)
	var ids: PackedByteArray = sec.ids
	var off: int = 0 if ly == 0 else _TOP_PLANE_OFF
	for i in range(_FACE_CELLS):
		out[i] = tab[ids[off + i]]
	return out

func _build_border(c: Vector2i, sy: int) -> Array:
	var own = _world._column_at(c)
	return [
		_fill_border_x(Vector2i(c.x + 1, c.y), sy, 0),
		_fill_border_x(Vector2i(c.x - 1, c.y), sy, 15),
		_fill_border_y(own, sy + 1, 0),
		_fill_border_y(own, sy - 1, 15),
		_fill_border_z(Vector2i(c.x, c.y + 1), sy, 0),
		_fill_border_z(Vector2i(c.x, c.y - 1), sy, 15),
	]

func _fluid_border_fast(c: Vector2i, sy: int, sec, fluid_def: Array, has_fluid: bool) -> Array:
	var out: Array = []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(_FACE_CELLS)
		out.append(b)
	if sec == null or not has_fluid:
		return out
	var ids: PackedByteArray = sec.ids
	var edge := [15, 0, 15, 0]
	var nb_layer := [0, 15, 0, 15]
	for k in range(4):
		var f: int = k if k < 2 else k + 2
		var sgn: int = 1 if (k == 0 or k == 2) else -1
		var nsec = _nb_section(Vector2i(c.x + (sgn if k < 2 else 0), c.y + (0 if k < 2 else sgn)), sy)
		if nsec == null:
			continue
		var bx := PackedByteArray()
		bx.resize(_FACE_CELLS)
		var nids: PackedByteArray = nsec.ids
		var npal: Array = nsec.pal
		if k < 2:
			var e_x: int = edge[k]
			var n_x: int = nb_layer[k]
			for v in range(16):
				var row: int = 16 * v
				var v_off: int = 16 * 16 * v
				for u in range(16):
					var fd: StringName = fluid_def[ids[e_x + 16 * u + v_off]]
					if fd != &"" and (npal[nids[n_x + 16 * u + v_off]] as McBlockState).def_id == fd:
						bx[row + u] = 1
		else:
			var e_z: int = 16 * edge[k]
			var n_z: int = 16 * nb_layer[k]
			for v in range(16):
				var row: int = 16 * v
				var v_off: int = 16 * 16 * v
				for u in range(16):
					var fd: StringName = fluid_def[ids[u + e_z + v_off]]
					if fd != &"" and (npal[nids[u + n_z + v_off]] as McBlockState).def_id == fd:
						bx[row + u] = 1
		out[f] = bx
	return out

func _fluid_border(c: Vector2i, sy: int) -> Array:
	var own = _world._column_at(c)
	var sec = own.section_at(sy) if own != null else null
	if sec == null:
		return _fluid_border_fast(c, sy, null, [], false)
	var n: int = sec.pal.size()
	var fluid_def: Array = []
	fluid_def.resize(n)
	var has_fluid := false
	for i in range(n):
		fluid_def[i] = &""
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"":
			continue
		var d := s.def()
		if d == null:
			d = Mc.blocks.get_def(s.def_id)
		if d.is_fluid:
			fluid_def[i] = s.def_id
			has_fluid = true
	return _fluid_border_fast(c, sy, sec, fluid_def, has_fluid)
