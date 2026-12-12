extends Node

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")
const LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _CustomMesher := preload("res://mc_engine/internal/custom_mesher.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _BiomeBlend := preload("res://mc_engine/internal/biome_blend.gd")

var _world = null
var _sched = null
var _center := Vector2i.ZERO
var _has_center: bool = false
var _radius: int = 0

var _views: Dictionary = {}

var _gen_frame: Dictionary = {}

var _ready_frames: Dictionary = {}

var _pending_secs: Dictionary = {}

var _light_retried: Dictionary = {}

var _nlit_retried: Dictionary = {}

var _executor: Callable = Callable()

var frozen: bool = false

const HANDLED := "__mc_bridge_handled__"

const _TINT_CHANNELS: Array[StringName] = [&"grass", &"foliage", &"water"]

func attach(world, scheduler) -> void:
	_world = world
	_sched = scheduler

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
	for c in _views.values():
		if is_instance_valid(c):
			c.free()
	_views.clear()
	_gen_frame.clear()
	_ready_frames.clear()
	_pending_secs.clear()
	ChunkView.clear_pending()
	_light_retried.clear()
	_nlit_retried.clear()
	_has_center = false

func recenter(pos: Vector3, radius: int) -> void:
	_radius = radius
	_center = WorldTopology.chunk_of(WorldTopology.floor_pos(pos))
	_has_center = true
	for r in range(radius + 2):
		for cell in _ring(r):
			var a: Vector2i = _center + cell
			if not _world.is_loaded(a):
				var key := "gen:%d,%d" % [a.x, a.y]
				_sched.push(_sched._LANE_STREAM, key, _do_gen.bind(a.x, a.y), r)

func _process(_delta: float) -> void:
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
			_sched.push(_sched._LANE_EDIT, key, _do_unload.bind(c.x, c.y))
			pushed += 1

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
			col = Mc.save._restore_column(cx, cz)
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
	LightEngine.block_apply(_world, st.c)
	_push_mesh_jobs(st.c)
	return null

func _mesh_job(cx: int, cz: int, sy: int) -> void:
	var c := Vector2i(cx, cz)
	var col = _world._column_at(c)
	if col == null:
		_pending_secs.erase(c)
		return
	if col.state < Column._LIT or not _neighbors_generated(c):
		if _pending_secs.has(c):
			col.state = Column._LIT
		return
	var res = null
	if col.section_at(sy) != null:
		var req: Dictionary = _mesh_request(c, sy)
		res = _run_executor("mesh", req)
		if res == HANDLED:
			return
		if res == null:
			var mopts: Dictionary = {"atlas_grid": req["atlas_grid"]}
			for k: Variant in [&"tint_face", &"fluid", &"fluid_border", &"partial"]:
				if req.has(k):
					mopts[k] = req[k]
			res = Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
				req["cell"], req["sky"], req["block"], req["border"],
				req["sky_border"], req["block_border"], req["cross"], mopts)
	_mesh_commit(c, sy, res)

func _mesh_request(c: Vector2i, sy: int) -> Dictionary:
	var sec = _world._column_at(c).section_at(sy)
	var lb := _build_light_border(c, sy)
	return {
		"cx": c.x, "cz": c.y, "sy": sy,
		"vox": _mesh_vox(sec), "sky": sec.sky, "block": sec.block_light,
		"opaque": _pal_table(sec, "opaque"), "solid": _pal_table(sec, "solid"),
		"tint": _pal_table(sec, "tint"), "cell": _pal_table(sec, "cell"),
		"cross": _pal_table(sec, "cross"),
		"tint_face": _pal_table(sec, "tint_face"),
		"fluid": _pal_table(sec, "fluid"),
		"partial": _pal_table(sec, "partial"),
		"fluid_border": _fluid_border(c, sy),
		"atlas_grid": _atlas_seam()["grid"],
		"border": _build_border(c, sy),
		"sky_border": lb[0], "block_border": lb[1],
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
		var d := Mc.blocks.get_def(s.def_id)
		if d.render_kind == &"custom":
			mask[i] = 1
			any = true
	if not any:
		return sec.ids
	var out := PackedByteArray()
	out.resize(WorldTopology._CELLS)
	for i in range(WorldTopology._CELLS):
		out[i] = 0 if mask[sec.ids[i]] == 1 else sec.ids[i]
	return out

func _has_custom_cells(sec) -> bool:
	for s: McBlockState in sec.pal:
		if s.def_id == &"":
			continue
		var d := Mc.blocks.get_def(s.def_id)
		if d.render_kind == &"custom":
			return true
	return false

func _mesh_augment(c: Vector2i, sy: int, sec, res: Dictionary) -> void:
	var split: Dictionary = _CustomMesher.split_translucent(sec, res["decor"], res["solid"])
	res["decor"] = split["decor"]
	res["solid"] = split["solid"]
	res["translucent"] = split["translucent"]
	if _has_custom_cells(sec):
		var atlas := _atlas_seam()
		var lb := _build_light_border(c, sy)
		var custom: Dictionary = _CustomMesher.build_custom(sec, lb[0], lb[1], atlas["map"], int(atlas["grid"]))
		res["solid"] = _CustomMesher.merge_surface(res["solid"], custom["solid"])
		res["translucent"] = _CustomMesher.merge_surface(res["translucent"], custom["translucent"])
		res["faces"] = int(res.get("faces", 0)) + int(custom.get("faces", 0))
	res["sub_boxes"] = _CustomMesher.sub_collision_boxes(sec)

func _section_biome_tint(c: Vector2i, sy: int) -> Dictionary:
	var colors_v: Variant = _Rule.value(&"biome_colors")
	if not (colors_v is Dictionary) or (colors_v as Dictionary).is_empty():
		return {}
	var col = _world._column_at(c)
	if col == null or not _has_biome_cells(col):
		return {}
	var y: int = sy * WorldTopology._SECTION + WorldTopology._SECTION / 2 + WorldTopology._MIN_Y
	var out := {}
	for ch: StringName in _TINT_CHANNELS:
		out[String(ch)] = _BiomeBlend.section_tint_color(_world, c.x, c.y, y, ch, Color(0, 0, 0))
	return out

func _has_biome_cells(col) -> bool:
	for b: int in col.biomes:
		if b != 0:
			return true
	return false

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
				var by: PackedByteArray = sky_b[2 + side]
				by[u + WorldTopology._SECTION * v] = _light_sample(c, nsy, u, ly, v, false)
				sky_b[2 + side] = by
				var byb: PackedByteArray = block_b[2 + side]
				byb[u + WorldTopology._SECTION * v] = _light_sample(c, nsy, u, ly, v, true)
				block_b[2 + side] = byb
	return [sky_b, block_b]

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
				rd["solid_pal"] = _pal_table(sec, "solid")
				_mesh_augment(c, sy, sec, rd)
				var tint := _section_biome_tint(c, sy)
				if not tint.is_empty():
					rd["biome_tint"] = tint
			view.sync_section(sy, res, sy * 16 + WorldTopology._MIN_Y, _radius)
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
		_world._bridge.cancel_column(cx, cz)
	for sy in range(Column._SECTION_COUNT):
		_sched.cancel("mesh:%d,%d,%d" % [cx, cz, sy])
	_world._drop_column(c)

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
		var box: bool = d.render_kind == &"box"
		match kind:
			"opaque":
				bytes[i] = 3 if box else ((2 if not d.cull_self else 1) if cube else 0)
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
				var tf: Variant = _world.block_material.get_meta(&"tint_face", null) if _world.block_material.has_meta(&"tint_face") else null
				var f6: Variant = (tf as Dictionary).get(s.def_id, null) if tf is Dictionary else null
				cells[i] = f6 if (f6 is PackedInt32Array and (f6 as PackedInt32Array).size() == 6) else PackedInt32Array([0, 0, 0, 0, 0, 0])
			"cell":
				cells[i] = Mesher.face_cells(s.def_id, d.render_kind == &"cross", atlas["map"], atlas["grid"])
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
	var tab: PackedByteArray = _pal_table(sec, "opaque")
	var out := PackedByteArray()
	out.resize(WorldTopology._CELLS)
	for i in range(WorldTopology._CELLS):
		out[i] = tab[sec.ids[i]]
	return out

func _build_border(c: Vector2i, sy: int) -> Array:
	var out: Array = []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(16 * 16)
		out.append(b)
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

func _nb_solid(c: Vector2i, sy: int):
	var col = _world._column_at(c)
	if col == null or col.state < Column._GENERATED:
		return null
	var sec = col.section_at(sy)
	if sec == null:
		return null
	return _section_solid(sec)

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
