class_name McWorld
extends Node

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _VolumeDda := preload("res://mc_engine/internal/volume_dda.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _BlockUpdates := preload("res://mc_engine/internal/block_updates.gd")
const _BrewingRuntime := preload("res://mc_engine/internal/brewing_runtime.gd")
const _BreakSettlement := preload("res://mc_engine/internal/break_settlement.gd")
const _FluidEngine := preload("res://mc_engine/internal/fluid_engine.gd")
const _ParticleEngine := preload("res://mc_engine/internal/particle_engine.gd")
const _BlockOutline := preload("res://mc_engine/internal/block_outline.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const _SkyRig := preload("res://mc_engine/internal/sky_rig.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _RandomTick := preload("res://mc_engine/internal/random_tick.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _ChunkCodec := preload("res://mc_engine/internal/chunk_codec.gd")
const _AdvStats := preload("res://mc_engine/internal/advancements_stats.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")

const _PortalRuntime := preload("res://mc_engine/internal/portal_runtime.gd")
const _RedstoneRuntime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _BossRuntime := preload("res://mc_engine/internal/boss_runtime.gd")
const _RaidRuntime := preload("res://mc_engine/internal/raid_runtime.gd")

const _Explosion := preload("res://mc_engine/internal/explosion.gd")
const _NightVision := preload("res://mc_engine/internal/night_vision.gd")

const _EnvDay := preload("res://mc_engine/internal/env/day.tres")
const _EnvUnder := preload("res://mc_engine/internal/env/underwater.tres")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _FOG_END_BLOCKS := 0.5
const _FOG_LENGTH_BLOCKS := 1.5
const _CAM_FAR_BLOCKS := 2
const _GEN_TASK_META := &"mc_gen_task"

const _PlaceholderAtlas := preload("res://mc_engine/internal/placeholder_atlas.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")

const _BiomeBlend := preload("res://mc_engine/internal/biome_blend.gd")
const _StructureEngine := preload("res://mc_engine/internal/structure_engine.gd")

signal chunk_ready(cx: int, cz: int)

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
var _cols_ver: int = 0
var _generators: Array = []
var _sorted_gens_prof: String = "__unset__"
var _sorted_gens_n: int = -1
var _sorted_gens_cache: Array = []

var _gen_owner: Array[StringName] = []
var _loading_id: StringName = &""

var _generating: Vector2i = Vector2i.ZERO
var _generating_on: bool = false

var _gen_warned: Dictionary = {}

var _scheduler = null
var _streamer = null
var _chunk_root: Node3D = null
var _ready_waiters: Dictionary = {}
var _live: bool = false

var _bridge = null

var _block_updates = null
var _portal = null
var _adv_subs: Array[int] = []
var _redstone = null
var _bosses = null
var _raid = null
var _brewing = null
var _fluid_engine = null
var _random_tick = null
var _particles = null
var _outline = null
var _sky_rig = null
var _weather = null
var _rain: GPUParticles3D = null
var _pending_edits: Array[Dictionary] = []
var _rng: RandomNumberGenerator = null

var _containers: Dictionary = {}
var _block_data: Dictionary = {}
var _layer: StringName = &"overworld"
var _layers: Dictionary = {}
var _layer_sky: bool = true
var _layer_ambient: float = 1.0
var _layer_sky_color: Variant = null
var _layer_fixed_sky: Variant = null

var _light_cols: Dictionary = {}

var _light_block: Dictionary = {}

var _sky_factor: float = 1.0
var _sky_f_tick: int = -1
var _sky_f_tod: int = -1
var _sky_f_w: float = -1.0
var _sky_f_cb_h: int = 0
var _sky_f_cb_o: int = 0
var _sky_f_val: float = 1.0

var _sky_cell_c: Vector2i = Vector2i(1, 1)
var _sky_cell_y: int = 1
var _sky_cell_set: bool = false
var _sky_day: Color = Color(0, 0, 0, 1)

var _env: WorldEnvironment = null
var _underwater: bool = false

var _env_day: Environment = null
var _env_under: Environment = null

var _view_radius: int = 0
var _sky_color: Color = Color.TRANSPARENT
var _far_cam: Camera3D = null

const _STAGE_RANK: Dictionary = {
	&"terrain": 0,
	&"carve": 1,
	&"surface": 2,
	&"decorate": 3,
	&"structure": 4,
}

func _ready() -> void:
	_NavScan.bind_world(self, _columns)
	_block_updates = _BlockUpdates.new(self)
	_portal = _PortalRuntime.new(self)
	_redstone = _RedstoneRuntime.new(self)
	_bosses = _BossRuntime.new(self)
	_raid = _RaidRuntime.new(self)
	_block_updates.attach_redstone(_redstone)
	chunk_ready.connect(_on_chunk_ready)
	_brewing = _BrewingRuntime.new(self)
	_fluid_engine = _FluidEngine.new()
	_random_tick = _RandomTick.new()
	_particles = _ParticleEngine.new()
	_particles.name = "Particles"
	_particles.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_particles)
	_outline = _BlockOutline.new()
	_outline.name = "BlockOutline"
	_outline.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_outline)
	_weather = _Weather.new()
	_rain = _make_rain()
	add_child(_rain)
	_weather.attach_rain(_rain)
	Mc.clock.tick.connect(_on_tick)
	Mc.clock.tick.connect(_sync_shared_materials, CONNECT_DEFERRED)
	_ensure_atlas()
	_install_bridge.call_deferred()
	_register_weather_fragment.call_deferred()
	Mc.events.on(&"mc:set_weather", _on_set_weather)

func _make_rain() -> GPUParticles3D:
	var node := GPUParticles3D.new()
	node.name = "RainParticles"
	node.process_mode = Node.PROCESS_MODE_PAUSABLE
	node.emitting = false
	node.visible = false
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.direction = Vector3(0, -1, 0)
	node.process_material = pm
	var pass_mesh := QuadMesh.new()
	var pass_mat := StandardMaterial3D.new()
	pass_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pass_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pass_mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	pass_mat.albedo_color = Color(0.5, 1.0, 1.0, 0.5)
	pass_mesh.material = pass_mat
	node.draw_pass_1 = pass_mesh
	return node

func _register_weather_fragment() -> void:
	if Mc.save == null or _weather == null:
		return
	Mc.save.register_fragment(&"mc:weather", _weather_save, _weather_load)
	Mc.save.register_fragment(&"mc:gamerules", _GameRules.snapshot, _GameRules.restore)
	Mc.save.register_fragment(&"mc:block_data", _block_data_save, _block_data_load)
	Mc.save.register_fragment(&"mc:layers", _layers_save, _layers_load)
	Mc.save.register_fragment(&"mc:advancements", _AdvStats.snapshot, _AdvStats.restore)
	Mc.save.register_fragment(&"mc:structure_spawns", _StructureEngine.spawned_snapshot,
		_StructureEngine.spawned_restore)
	if _bosses != null:
		Mc.save.register_fragment(&"mc:bosses", _bosses.snapshot, _bosses.restore)

func _on_set_weather(state: StringName) -> void:
	if _weather != null:
		_weather.force_state(state)

func _weather_save() -> Dictionary:
	if _weather == null:
		return {}
	return _weather.snapshot()

func _weather_load(data: Dictionary, _version: int) -> bool:
	if _weather != null:
		_weather.restore(data)
	return true

func _ensure_atlas() -> void:
	var v: Variant = _block_material.get_shader_parameter(&"atlas")
	if not (v is Texture2D):
		_block_material.set_shader_parameter(&"atlas", _PlaceholderAtlas.make())
	_block_material.set_shader_parameter(&"biome_lut", _ChunkView.lut_texture())

func get_block(pos: Vector3i) -> McBlockState:
	var py: int = pos.y
	if py < _WorldTopology._MIN_Y or py >= _WorldTopology._MIN_Y + _WorldTopology._WORLD_H:
		return _Section._AIR
	var col: Variant = _columns.get(Vector2i(pos.x >> 4, pos.z >> 4))
	if col == null:
		return _Section._AIR
	var sec = col.sections[(py - _WorldTopology._MIN_Y) >> 4]
	if sec == null:
		return _Section._AIR
	return sec.pal[sec.ids[(pos.x & 15) + 16 * ((pos.z & 15) + 16 * ((py - _WorldTopology._MIN_Y) & 15))]]

func get_biome(pos: Vector3i) -> StringName:
	var py: int = pos.y
	if py < _WorldTopology._MIN_Y or py >= _WorldTopology._MIN_Y + _WorldTopology._WORLD_H:
		return &""
	var col: Variant = _columns.get(Vector2i(pos.x >> 4, pos.z >> 4))
	if col == null:
		return &""
	var biomes: PackedByteArray = col.biomes
	if biomes.is_empty():
		return &""
	var sy: int = (py - _WorldTopology._MIN_Y) >> 4
	var by: int = ((py - _WorldTopology._MIN_Y) & 15) >> 2
	var bi: int = ((pos.x & 15) >> 2) + 4 * (((pos.z & 15) >> 2) + 4 * (by + 4 * sy))
	if bi < 0 or bi >= biomes.size():
		return &""
	var pi: int = biomes[bi]
	return col.biome_pal[pi] if pi < col.biome_pal.size() else &""

func set_biome(pos: Vector3i, id: StringName) -> void:
	if not _WorldTopology.in_world(pos.y):
		return
	var c: Vector2i = _WorldTopology.chunk_of(pos)
	if _generating_on and c != _generating:
		_warn_gen_neighbor(c)
		return
	if not _columns.has(c):
		return
	var col = _columns[c]
	var in_c := _WorldTopology.in_chunk(pos)
	col.set_biome(Vector3i(in_c.x, pos.y, in_c.z), id)
	if col.modified:
		col.save_dirty = true

func edit(pos: Vector3i, block: McBlockState, cause: StringName = &"pack") -> bool:
	if not _WorldTopology.in_world(pos.y):
		return false
	var c: Vector2i = _WorldTopology.chunk_of(pos)
	if _generating_on:
		if c != _generating:
			_warn_gen_neighbor(c)
			return false
		return _columns[c].set_block(_WorldTopology.in_chunk(pos), block)
	if not _columns.has(c):
		return false
	var col = _columns[c]
	if col.state < _Column._GENERATED:
		return false
	var old := get_block(pos)
	var cb := Mc.hooks.get_hook(&"can_edit")
	if cb.is_valid() and not bool(cb.call(cause, pos, block if cause == &"player_place" else old,
			Mc.game.player if Mc.game != null else null)):
		return false
	if not col.set_block(_WorldTopology.in_chunk(pos), block):
		return false
	_NavScan.invalidate_cell(pos)
	if cause != &"generation":
		col.modified = true
		col.save_dirty = true
		_mark_dirty_and_queue(c, pos, old, block)
		var entry := {"pos": pos, "old": old, "new": block, "cause": cause}
		if cause == &"player_break":
			var player = Mc.game.player if Mc.game != null else null
			if player != null and player.inventory != null:
				entry["tool"] = player.inventory.get_slot(player.selected_slot)
		_pending_edits.append(entry)
	return true

func _on_tick(_n: int) -> void:
	if _generating_on:
		return
	_weather_tick()
	var day_before := _sky_day
	_biome_sky_day()
	var f: float = _day_factor() * _Weather.sky_mult() * _layer_sky_mult()
	if not is_equal_approx(f, _sky_factor) or _sky_day != day_before:
		_sky_factor = f
		_block_material.set_shader_parameter(&"sky_factor", f)
		_block_material.set_shader_parameter(&"ambient_light", _layer_ambient)
		_ChunkView.sync_translucent(_block_material)
		_update_sky_color(f, true)
	_sky_rig_update()
	_apply_camera_far()
	_update_underwater_visual()
	_block_updates.process_tick()
	if _portal != null:
		_portal.process_tick()
	if _redstone != null:
		_redstone.process_tick()
	if _bosses != null:
		_bosses.process_tick()
	if _raid != null:
		_raid.process_tick()
	if _brewing != null:
		_brewing.tick()
	_fluid_engine.process_tick(Mc.clock.tick_count)
	if _random_tick != null:
		_ensure_rng()
		_random_tick.tick(_columns, _rng, _cols_ver)
	_flush_edits()

func _sync_shared_materials(_n: int) -> void:
	_ChunkView.sync_translucent(_block_material)

func _weather_tick() -> void:
	if _weather == null:
		return
	_weather.tick()

func _sky_rig_update() -> void:
	if _sky_rig == null or not is_inside_tree():
		return
	var cam := get_viewport().get_camera_3d()
	var pos := _spawn_point
	if cam != null:
		pos = cam.global_position
	elif Mc.game != null and Mc.game.player != null:
		pos = (Mc.game.player as Node3D).global_position
	_sky_rig.update(pos)

func _ensure_sky_rig() -> void:
	if _sky_rig != null:
		_sky_rig.free()
		_sky_rig = null
	var rig := _SkyRig.new()
	if not rig.build():
		rig.free()
		return
	add_child(rig)
	_sky_rig = rig

func _day_phase(f: float) -> float:
	var curve_v: Variant = _Rule.value(&"daylight_curve")
	var floor_f: float = 1.0
	if curve_v is Array:
		for pt: Variant in curve_v:
			if pt is Array and pt.size() >= 2:
				floor_f = minf(floor_f, float(pt[1]))
	var span: float = 1.0 - floor_f
	if span <= 0:
		return 0
	return clampf((f - floor_f) / span, 0, 1)

func _rule_color(name: StringName) -> Color:
	var v: Variant = _Rule.value(name)
	if v is Color:
		return v
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v
		var alpha: int = int(a[3]) if a.size() >= 4 else 255
		return Color8(int(a[0]), int(a[1]), int(a[2]), alpha)
	return Color(0, 0, 0, 1)

func _update_sky_color(f: float, force: bool = false) -> void:
	if _env_day == null:
		return
	var t: float = _day_phase(f)
	var day := _biome_sky_day()
	var c: Color = _rule_color(&"sky_night_color").lerp(day, t)
	if _layer_sky_color is Color:
		c = _layer_sky_color
		day = _layer_sky_color
	if force or not c.is_equal_approx(_sky_color):
		_sky_color = c
		_env_day.background_color = c
		_env_day.fog_light_color = c
	if _sky_rig != null:
		_sky_rig.set_day_color(day)

func _biome_sky_day() -> Color:
	var base := _rule_color(&"sky_day_color")
	var at := _WorldTopology.floor_pos(_sky_anchor())
	var c := _WorldTopology.chunk_of(at)
	var sy := _WorldTopology.section_of(at.y)
	if _sky_cell_set and c == _sky_cell_c and sy == _sky_cell_y:
		return _sky_day
	_sky_cell_c = c
	_sky_cell_y = sy
	_sky_cell_set = true
	_sky_day = _BiomeBlend.window_color(self, c, sy, &"sky", base)
	return _sky_day

func _sky_anchor() -> Vector3:
	if is_inside_tree():
		var cam := get_viewport().get_camera_3d()
		if cam != null:
			return cam.global_position
	if Mc.game != null and Mc.game.player != null:
		return (Mc.game.player as Node3D).global_position
	return _spawn_point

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

func _ensure_env() -> void:
	if _env_day == null:
		_env_day = _EnvDay.duplicate()
		_env_under = _EnvUnder.duplicate()
		var e: Environment = _env_day
		e.fog_enabled = true
		e.fog_mode = Environment.FOG_MODE_DEPTH
		e.fog_depth_curve = 1.0
		e.fog_density = 1.0
		e.fog_sky_affect = 1.0
		e.fog_aerial_perspective = 0
		e.fog_sun_scatter = 0
		_sky_color = Color.TRANSPARENT
		_sync_view_range(_view_radius)
	if _env == null:
		_env = get_node_or_null(^"WorldEnv") as WorldEnvironment
		if _env == null:
			_env = WorldEnvironment.new()
			_env.name = "WorldEnv"
			add_child(_env)
	_env.environment = _env_day

func _sync_view_range(radius: int) -> void:
	if radius <= 0:
		return
	_view_radius = radius
	var cs: float = float(_WorldTopology._SECTION)
	var vr: float = float(radius + 1) * cs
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
	_far_cam = null
	_apply_camera_far(radius)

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
	var nu_limit: int = _block_updates._limit()
	var fluid_rules: Dictionary = _fluid_engine._rules()
	var has_fluid_rules: bool = not fluid_rules.is_empty()
	var group_cb: Callable = Mc.hooks.get_hook(&"break_group") if Mc.hooks != null else Callable()
	var has_group_cb: bool = group_cb.is_valid()
	var drops_cb: Callable = Mc.hooks.get_hook(&"block_drops") if Mc.hooks != null else Callable()
	var xp_cb: Callable = Mc.hooks.get_hook(&"xp_reward") if Mc.hooks != null else Callable()
	var empty_tool := McStack.new()
	var empty_state := McBlockState.new()
	var first_pass: Dictionary = {}
	var moved_in: Dictionary = {}
	for e in snapshot:
		if not first_pass.has(e.pos):
			first_pass[e.pos] = true
		if e.cause == &"moved" and not (e.new as McBlockState).is_air():
			moved_in[e.pos] = true
	for i in range(snapshot.size()):
		var e: Dictionary = snapshot[i]
		if e.cause != &"player_break" and e.cause != &"entity" and e.cause != &"explosion":
			continue
		var old_def = e.old.def()
		if old_def == null:
			continue
		var off: Vector3i = _BlockUpdates.twin_offset(old_def, e.old)
		if off == Vector3i.ZERO:
			continue
		var twin: Vector3i = e.pos + off
		for j in range(i + 1, snapshot.size()):
			var other: Dictionary = snapshot[j]
			if other.pos == twin and other.old.def_id == e.old.def_id:
				var dep: Dictionary = other if e.cause == &"player_break" \
					or other.cause != &"player_break" else e
				dep["group"] = true
				dep["twin"] = true
				break
	for e in snapshot:
		Mc.events.emit(&"block_edited", [e.pos, e.old, e.new, e.cause])
		var tool: McStack = e.get("tool", null)
		if e.cause == &"player_break" or e.cause == &"entity" or e.cause == &"explosion":
			if tool == null:
				tool = empty_tool
			if not bool(e.get("twin", false)):
				_BreakSettlement.settle(self, e.pos, e.old, tool, e.cause,
					false, drops_cb, xp_cb)
			if has_group_cb and not bool(e.get("group", false)):
				var members: Array = _expand_group(e, group_cb)
				if not members.is_empty():
					Mc.events.emit(&"block_group_broken", [e.pos, members, e.cause])
					var member_set: Dictionary = {}
					for p: Vector3i in members:
						member_set[p] = true
					var base: int = _pending_edits.size()
					for p: Vector3i in members:
						self.edit(p, empty_state, e.cause)
					for i in range(base, _pending_edits.size()):
						if member_set.has(_pending_edits[i].pos):
							_pending_edits[i]["group"] = true
							_pending_edits[i]["tool"] = tool
			if e.cause == &"player_break" and not bool(e.get("group", false)):
				var player = Mc.game.player if Mc.game != null else null
				if player != null:
					_BreakSettlement.apply_durability(player, tool, e.old, false,
						_BreakSettlement.creative_break(self))
				Mc.events.emit(&"block_broken", [e.pos, e.old, player])
			if not bool(e.get("group", false)):
				for twin: Vector3i in _twin_of(e.pos, e.old):
					edit(twin, empty_state, &"pack")
		if _is_container(e.old) and not _is_container(e.new):
			_container_dropped(e.pos)
		var replaced := false
		if first_pass.has(e.pos):
			first_pass.erase(e.pos)
			var settled: McBlockState = get_block(e.pos)
			replaced = e.old.def_id != settled.def_id
			if settled.is_air() or (replaced and not moved_in.has(e.pos)):
				_block_data.erase(e.pos)
		_block_updates.enqueue_neighbors(e.pos, e.new, nu_limit, replaced)
		if _portal != null:
			_portal.wake_around(e.pos)
		if _redstone != null:
			if e.cause == &"moved":
				_redstone.wake_moved(e.pos)
			else:
				_redstone.wake(e.pos)
			_redstone.on_edit(e.pos, e.old, e.new, tool)
		if _bosses != null:
			_bosses.on_edit(e.pos, e.new)
		if _brewing != null:
			_brewing.on_edit(e.pos, e.old, e.new)
		if has_fluid_rules:
			_fluid_engine.on_edit(e.pos, e.old, e.new, fluid_rules)

func _twin_of(pos: Vector3i, old: McBlockState) -> Array:
	if old == null or old.is_air():
		return []
	var def := old.def()
	if def == null:
		return []
	if def.properties.is_empty() or not def.properties.has(&"half"):
		return []
	var other_half := ""
	var offset := _BlockUpdates.twin_offset(def, old)
	if offset == Vector3i.ZERO:
		return []
	if offset.y != 0:
		other_half = "upper" if offset.y > 0 else "lower"
	else:
		var part: Variant = old.get_prop(&"half")
		other_half = "head" if String(part) == "foot" else "foot"
	var twin := pos + offset
	if not _WorldTopology.in_world(twin.y) or not is_loaded(_WorldTopology.chunk_of(twin)):
		return []
	var ts := get_block(twin)
	if ts.def_id != old.def_id or str(ts.get_prop(&"half")) != other_half:
		return []
	return [twin]

func _expand_group(e: Dictionary, cb_in: Callable = Callable()) -> Array:
	var cb := cb_in if cb_in.is_valid() else Mc.hooks.get_hook(&"break_group")
	if not cb.is_valid():
		return []
	var raw: Variant = cb.call(e.pos, e.old, e.cause)
	if not (raw is Array):
		return []
	var members: Array = []
	var seen: Dictionary = {}
	for v: Variant in raw:
		if not (v is Vector3i):
			continue
		var p: Vector3i = v
		if p == e.pos:
			continue
		if not _WorldTopology.in_world(p.y):
			continue
		if not is_loaded(_WorldTopology.chunk_of(p)):
			continue
		if get_block(p).is_air():
			continue
		if seen.has(p):
			continue
		seen[p] = true
		members.append(p)
	return members

func _ensure_rng() -> void:
	if _rng == null:
		_rng = RandomNumberGenerator.new()
		_rng.seed = _seed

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

func _fill_gen(origin: Vector3i, size: Vector3i, block: McBlockState) -> int:
	if size.x <= 0 or size.y <= 0 or size.z <= 0:
		return 0
	var col = _columns.get(_generating)
	if col == null:
		return 0
	var ox: int = _generating.x << 4
	var oz: int = _generating.y << 4
	var x0: int = maxi(origin.x, ox)
	var x1: int = mini(origin.x + size.x - 1, ox + 15)
	var z0: int = maxi(origin.z, oz)
	var z1: int = mini(origin.z + size.z - 1, oz + 15)
	var r0: int = maxi(origin.y - _WorldTopology._MIN_Y, 0)
	var r1: int = mini(origin.y + size.y - 1 - _WorldTopology._MIN_Y, _WorldTopology._WORLD_H - 1)
	if x0 > x1 or z0 > z1 or r0 > r1:
		return 0
	var lx0: int = x0 & 15
	var lx1: int = x1 & 15
	var lz0: int = z0 & 15
	var lz1: int = z1 & 15
	var sy0: int = r0 >> 4
	var sy1: int = r1 >> 4
	var full_xz: bool = lx0 == 0 and lx1 == 15 and lz0 == 0 and lz1 == 15
	var n: int = (lx1 - lx0 + 1) * (lz1 - lz0 + 1) * (r1 - r0 + 1)
	for sy in range(sy0, sy1 + 1):
		var ly0: int = (r0 & 15) if sy == sy0 else 0
		var ly1: int = (r1 & 15) if sy == sy1 else 15
		var sec = col.ensure_section(sy)
		var idx: int = sec.index_of(block)
		if idx < 0:
			continue
		if full_xz and ly0 == 0 and ly1 == 15:
			sec.ids.fill(idx)
			sec.non_air = _WorldTopology._CELLS if idx != 0 else 0
			continue
		var na: int = sec.non_air
		if lx0 == lx1 and lz0 == lz1:
			var base_i: int = lx0 + 16 * lz0 + ly0 * 16 * 16
			if na >= 0:
				if idx != 0:
					for _y in range(ly0, ly1 + 1):
						if sec.ids[base_i] == 0:
							na += 1
						sec.ids[base_i] = idx
						base_i += 16 * 16
				else:
					for _y in range(ly0, ly1 + 1):
						if sec.ids[base_i] != 0:
							na -= 1
						sec.ids[base_i] = 0
						base_i += 16 * 16
				sec.non_air = na
			else:
				for _y in range(ly0, ly1 + 1):
					sec.ids[base_i] = idx
					base_i += 16 * 16
				if idx == 0:
					sec.non_air = -1
		else:
			if na >= 0:
				if idx != 0:
					for ly in range(ly0, ly1 + 1):
						var y_off: int = ly * 16 * 16
						for lz in range(lz0, lz1 + 1):
							var row: int = y_off + 16 * lz
							for lx in range(lx0, lx1 + 1):
								if sec.ids[row + lx] == 0:
									na += 1
								sec.ids[row + lx] = idx
				else:
					for ly in range(ly0, ly1 + 1):
						var y_off: int = ly * 16 * 16
						for lz in range(lz0, lz1 + 1):
							var row: int = y_off + 16 * lz
							for lx in range(lx0, lx1 + 1):
								if sec.ids[row + lx] != 0:
									na -= 1
								sec.ids[row + lx] = 0
				sec.non_air = na
			else:
				for ly in range(ly0, ly1 + 1):
					var y_off: int = ly * 16 * 16
					for lz in range(lz0, lz1 + 1):
						var row: int = y_off + 16 * lz
						for lx in range(lx0, lx1 + 1):
							sec.ids[row + lx] = idx
				if idx == 0:
					sec.non_air = -1
	return n

func _warn_gen_neighbor(c: Vector2i) -> void:
	if _gen_warned.has(c):
		return
	_gen_warned[c] = true
	push_warning("McWorld：生成期写拒绝（目标列 %s 非生成列）" % c)

func get_container(pos: Vector3i) -> McInventory:
	if not is_loaded(_WorldTopology.chunk_of(pos)):
		return null
	var st := get_block(pos)
	if not _is_container(st):
		return _entity_container(pos)
	if _containers.has(pos):
		return _containers[pos]
	var inv := McInventory.new((st.def() as McBlockDef).inventory_size)
	_containers[pos] = inv
	_watch_container(pos, inv)
	if _brewing != null and _brewing.is_brewing(st):
		_brewing.watch(pos)
	return inv

func _watch_container(pos: Vector3i, inv: McInventory) -> void:
	inv.changed.connect(func() -> void:
		if _redstone != null:
			_redstone.wake(pos))

func _entity_container(pos: Vector3i) -> McInventory:
	if Mc.entities == null:
		return null
	var table_v: Variant = _Rule.value(&"entity_containers")
	if not (table_v is Dictionary) or (table_v as Dictionary).is_empty():
		return null
	for hit_v in Mc.entities.overlap(Vector3(pos) + Vector3(0.5, 0.5, 0.5), 0.5, McEntities.LAYER_ENTITY):
		var cart := hit_v as McEntity
		if cart == null or cart.def == null:
			continue
		if not (table_v as Dictionary).has(String(cart.def.id)):
			continue
		if _RedstoneRuntime.cart_cell(cart.global_position) != pos:
			continue
		return _Rails.cart_container(cart)
	return null

func _is_container(st) -> bool:
	if st == null or (st as McBlockState).is_air():
		return false
	var d := (st as McBlockState).def()
	return d != null and d.inventory_size > 0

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

func current_layer() -> StringName:
	return _layer

func switch_layer(id: StringName) -> bool:
	if id == &"":
		return false
	if id == _layer:
		return true
	var prev := _layer
	_layers[prev] = {
		"columns": _stash_columns(),
		"containers": _containers.duplicate(),
		"block_data": _block_data.duplicate(true),
		"spawn_point": _spawn_point,
	}
	_fail_waiters()
	_NavScan.invalidate_all()
	_pending_edits.clear()
	_block_updates.clear()
	if _redstone != null:
		_redstone.clear()
	if _bosses != null:
		_bosses.clear()
	if _raid != null:
		_raid.clear()
	if _brewing != null:
		_brewing.clear()
	_fluid_engine.clear()
	_light_cols.clear()
	_light_block.clear()
	_layer = id
	if _layers.has(id):
		var snap: Dictionary = _layers[id]
		_columns = (snap["columns"] as Dictionary).duplicate()
		_containers = (snap["containers"] as Dictionary).duplicate()
		_block_data = (snap["block_data"] as Dictionary).duplicate(true)
		_spawn_point = snap["spawn_point"]
		_layers.erase(id)
	else:
		_columns = {}
		_containers = {}
		_block_data = {}
	_cols_ver += 1
	_NavScan.bind_world(self, _columns)
	if _redstone != null:
		_redstone.restore_ticks(_block_data)
		_redstone.rescan_loaded()
	_refresh_layer_env()
	if _streamer != null:
		if _FrameScheduler.is_running():
			_streamer.relayer.call_deferred()
		else:
			_streamer.relayer()
	if Mc.events != null:
		Mc.events.emit(&"layer_changed", [prev, id])
	_record_layer_stat(id)
	return true

func _record_layer_stat(id: StringName) -> void:
	var stats_v: Variant = _Rule.value(&"advancement_layer_stats")
	if not (stats_v is Dictionary):
		return
	var stats: Dictionary = stats_v
	var key_v: Variant = stats.get(String(id), stats.get(id, null))
	if (key_v is String or key_v is StringName) and String(key_v) != "":
		_AdvStats._record(&"custom", StringName(String(key_v)), 1,
			Mc.game.player if Mc.game != null else null)

func _stash_columns() -> Dictionary:
	var out: Dictionary = {}
	for c: Vector2i in _columns:
		var col: Variant = _columns[c]
		if col == null or col.has_meta(_GEN_TASK_META):
			continue
		out[c] = col
	return out

func _fail_waiters() -> void:
	for arr_v: Variant in _ready_waiters.values():
		for w in arr_v:
			w.fail()
	_ready_waiters.clear()

func _layers_save() -> Dictionary:
	var out: Dictionary = {"active": String(_layer), "inactive": {}}
	var inactive: Dictionary = {}
	for lid: StringName in _layers:
		var snap: Dictionary = _layers[lid]
		var cols_out: Array = []
		var cols: Dictionary = snap.get("columns", {})
		for c_v: Variant in cols.values():
			if c_v != null and c_v.modified:
				cols_out.append(_ChunkCodec.encode(c_v))
		var bd_out: Dictionary = {}
		var bd: Dictionary = snap.get("block_data", {})
		for pos: Vector3i in bd:
			bd_out["%d,%d,%d" % [pos.x, pos.y, pos.z]] = (bd[pos] as Dictionary).duplicate(true)
		var sp: Vector3 = snap.get("spawn_point", Vector3.ZERO)
		inactive[String(lid)] = {
			"columns": cols_out,
			"block_data": bd_out,
			"containers": _containers_encode(snap.get("containers", {})),
			"spawn_point": [sp.x, sp.y, sp.z],
		}
	out["inactive"] = inactive
	return out

func _layers_load(data: Dictionary, _version: int) -> bool:
	var inactive_v: Variant = data.get("inactive", {})
	if not (inactive_v is Dictionary):
		return true
	for lid_s: Variant in (inactive_v as Dictionary).keys():
		var lid := StringName(String(lid_s))
		var entry: Dictionary = (inactive_v as Dictionary)[lid_s]
		var cols: Dictionary = {}
		for cd_v: Variant in entry.get("columns", []):
			if cd_v is Dictionary:
				var col = _ChunkCodec.decode(cd_v)
				col.state = _Column._GENERATED
				cols[Vector2i(col.cx, col.cz)] = col
		var bd: Dictionary = {}
		var bd_v: Variant = entry.get("block_data", {})
		if bd_v is Dictionary:
			for k_v: Variant in (bd_v as Dictionary).keys():
				var parts := String(k_v).split(",")
				if parts.size() == 3 and (bd_v as Dictionary)[k_v] is Dictionary:
					bd[Vector3i(int(parts[0]), int(parts[1]), int(parts[2]))] = ((bd_v as Dictionary)[k_v] as Dictionary).duplicate(true)
		var sp := Vector3.ZERO
		var sp_v: Variant = entry.get("spawn_point")
		if sp_v is Array and (sp_v as Array).size() == 3:
			sp = Vector3(float(sp_v[0]), float(sp_v[1]), float(sp_v[2]))
		var cont_v: Variant = entry.get("containers", {})
		_layers[lid] = {"columns": cols, "containers": _containers_decode(cont_v if cont_v is Dictionary else {}),
			"block_data": bd, "spawn_point": sp}
	return true

func get_block_data(pos: Vector3i) -> Dictionary:
	if not _block_data.has(pos):
		return {}
	return (_block_data[pos] as Dictionary).duplicate(true)

func set_block_data(pos: Vector3i, data: Dictionary) -> void:
	if data == null or data.is_empty():
		_block_data.erase(pos)
		return
	_block_data[pos] = data.duplicate(true)

func _block_data_save() -> Dictionary:
	var out: Dictionary = {}
	for pos: Vector3i in _block_data:
		out["%d,%d,%d" % [pos.x, pos.y, pos.z]] = (_block_data[pos] as Dictionary).duplicate(true)
	return out

func _block_data_load(data: Dictionary, _version: int) -> bool:
	_block_data.clear()
	for key_v: Variant in data.keys():
		var parts := String(key_v).split(",")
		if parts.size() != 3:
			continue
		var val_v: Variant = data[key_v]
		if val_v is Dictionary:
			_block_data[Vector3i(int(parts[0]), int(parts[1]), int(parts[2]))] = (val_v as Dictionary).duplicate(true)
	if _redstone != null:
		_redstone.restore_ticks(_block_data)
	return true

func _containers_save() -> Dictionary:
	return _containers_encode(_containers)

func _containers_load(data: Dictionary, _version: int) -> bool:
	_containers = _containers_decode(data)
	return true

func _containers_encode(src: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for pos: Vector3i in src:
		var inv: McInventory = src[pos]
		if inv != null:
			out["%d,%d,%d" % [pos.x, pos.y, pos.z]] = inv._to_array()
	return out

func _containers_decode(data: Dictionary) -> Dictionary:
	var out: Dictionary = {}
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
		var pos := Vector3i(int(parts[0]), int(parts[1]), int(parts[2]))
		_watch_container(pos, inv)
		out[pos] = inv
	return out

func get_block_light(pos: Vector3i) -> int:
	var py: int = pos.y
	if py < _WorldTopology._MIN_Y or py >= _WorldTopology._MIN_Y + _WorldTopology._WORLD_H:
		return 0
	var col = _columns.get(Vector2i(pos.x >> 4, pos.z >> 4))
	if col == null:
		return 0
	var sec = col.sections[(py - _WorldTopology._MIN_Y) >> 4]
	if sec == null:
		return 0
	return sec.block_light[(pos.x & 15) + 16 * ((pos.z & 15) + 16 * ((py - _WorldTopology._MIN_Y) & 15))]

func _cached_sky_factor() -> float:
	var t_now: int = int(Mc.clock.tick_count)
	var tod: int = int(Mc.clock.time_of_day)
	var wm: float = _Weather.sky_mult()
	var cb: Callable = Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	var cb_h: int = cb.hash()
	var cb_o: int = cb.get_object_id()
	if t_now > 0 and t_now == _sky_f_tick and tod == _sky_f_tod and wm == _sky_f_w \
			and cb_h == _sky_f_cb_h and cb_o == _sky_f_cb_o:
		return _sky_f_val
	_sky_f_tick = t_now
	_sky_f_tod = tod
	_sky_f_w = wm
	_sky_f_cb_h = cb_h
	_sky_f_cb_o = cb_o
	_sky_f_val = _day_factor() * wm * _layer_sky_mult()
	return _sky_f_val

func _layer_sky_mult() -> float:
	return float(1) if _layer_sky else float(0)

func _day_factor() -> float:
	if _layer_fixed_sky != null:
		return float(_layer_fixed_sky)
	return Mc.clock.sky_light_factor()

func _refresh_layer_env() -> void:
	_layer_sky = _LayerDefs.has_sky(_layer)
	_layer_ambient = _LayerDefs.ambient(_layer)
	_layer_sky_color = _LayerDefs.sky_color(_layer)
	_layer_fixed_sky = _LayerDefs.fixed_sky(_layer)
	_sky_f_tick = -1
	_sky_cell_set = false
	_sky_factor = _day_factor() * _Weather.sky_mult() * _layer_sky_mult()
	if _sky_rig != null:
		_sky_rig.visible = _layer_sky
	_block_material.set_shader_parameter(&"sky_factor", _sky_factor)
	_block_material.set_shader_parameter(&"ambient_light", _layer_ambient)
	_ChunkView.sync_translucent(_block_material)
	_update_sky_color(_sky_factor, true)

func get_sky_light(pos: Vector3i) -> int:
	if not _WorldTopology.in_world(pos.y):
		return 0
	var col = _columns.get(_WorldTopology.chunk_of(pos))
	if col == null:
		return 0
	var f: float = _cached_sky_factor()
	var sec = col.section_at(_WorldTopology.section_of(pos.y))
	if sec == null:
		var p0 := _WorldTopology.in_chunk(pos)
		var geom := 15 if pos.y >= col.heightmap[p0.x + 16 * p0.z] else 0
		return clampi(roundi(geom * f), 0, 15)
	return clampi(roundi(sec.sky[_cell_index(pos)] * f), 0, 15)

func _cell_index(pos: Vector3i) -> int:
	var p := _WorldTopology.in_chunk(pos)
	return p.x + 16 * (p.z + 16 * _WorldTopology.in_section(pos.y))

func _section_for_read(pos: Vector3i):
	if not _WorldTopology.in_world(pos.y):
		return null
	var col = _columns.get(_WorldTopology.chunk_of(pos))
	if col == null:
		return null
	return col.section_at(_WorldTopology.section_of(pos.y))

func fluid_level(pos: Vector3i) -> int:
	var st := get_block(pos)
	if st == null or st.def() == null or not st.def().is_fluid:
		return -1
	var v: Variant = st.get_prop(&"level")
	if v is int:
		return v
	return 8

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

func explode(center: Vector3, power: float, source: Node = null) -> void:
	_Explosion.explode(self, center, power, source)

func is_loaded(c: Vector2i) -> bool:
	if not _columns.has(c):
		return false
	return _columns[c].state >= _Column._GENERATED

func chunk_of(p: Vector3i) -> Vector2i:
	return _WorldTopology.chunk_of(p)

func stream_around(pos: Vector3, radius_chunks: int) -> void:
	if radius_chunks == 0 or _streamer == null:
		return
	_sync_view_range(radius_chunks)
	_streamer.recenter(pos, radius_chunks)

func ready_at(pos: Vector3) -> Signal:
	var shot := _OneShot.new()
	var c := _WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))
	var col = _columns.get(c)
	if col != null and col.state >= _Column._READY:
		_finish_ready.call_deferred(shot)
	elif not _live:
		_fail_ready.call_deferred(shot)
	else:
		if not _ready_waiters.has(c):
			_ready_waiters[c] = []
		_ready_waiters[c].append(shot)
	return shot.done

func _finish_ready(shot) -> void:
	await get_tree().process_frame
	shot.ok()

func _fail_ready(shot) -> void:
	shot.fail()

func _on_chunk_ready(cx: int, cz: int) -> void:
	if _redstone != null:
		_redstone.on_chunk_ready(cx, cz)

func _notify_ready(c: Vector2i) -> void:
	chunk_ready.emit(c.x, c.y)
	if _ready_waiters.has(c):
		var waiters: Array = _ready_waiters[c]
		_ready_waiters.erase(c)
		for w in waiters:
			w.ok()

func _drop_column(c: Vector2i) -> void:
	_columns.erase(c)
	_cols_ver += 1
	_light_cols.erase(c)
	_light_block.erase(c)
	_NavScan.invalidate_column(c.x, c.y)
	if _ready_waiters.has(c):
		var waiters: Array = _ready_waiters[c]
		_ready_waiters.erase(c)
		for w in waiters:
			w.fail()

func _mark_dirty_and_queue(c: Vector2i, pos: Vector3i, old_st: McBlockState, block: McBlockState) -> void:
	var sy: int = _WorldTopology.section_of(pos.y)
	var col = _columns.get(c)
	if col == null:
		return
	col.dirty |= _Column._DIRTY_MESH
	var sec = col.section_at(sy)
	if sec == null or not sec.dirty_mesh:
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
	if _scheduler == null or _streamer == null:
		return
	var op_changed := _LightEngine.opacity(old_st) != _LightEngine.opacity(block)
	var em_changed := _LightEngine.emission(old_st) != _LightEngine.emission(block)
	if not op_changed and not em_changed:
		return
	var had_light: bool = _light_block.has(c)
	if op_changed:
		if not _light_cols.has(c):
			_light_cols[c] = {}
		_light_cols[c][Vector2i(p.x, p.z)] = true
	if em_changed or op_changed:
		_light_block[c] = true
	if not had_light:
		_scheduler.push(_FrameScheduler._LANE_EDIT, "light:%d,%d" % [c.x, c.y],
			_streamer._light_job.bind(c.x, c.y))
	if not em_changed:
		return
	var rad: int = _LightEngine.MAX_LEVEL - 1
	var pushed := {}
	var dx_lo: bool = p.x < rad
	var dx_hi: bool = _WorldTopology._SECTION - 1 - p.x < rad
	var dz_lo: bool = p.z < rad
	var dz_hi: bool = _WorldTopology._SECTION - 1 - p.z < rad
	var rx: int = _WorldTopology._SECTION - 1 - p.x
	var rz: int = _WorldTopology._SECTION - 1 - p.z
	if dx_lo:
		pushed[Vector2i(c.x - 1, c.y)] = true
	if dx_hi:
		pushed[Vector2i(c.x + 1, c.y)] = true
	if dz_lo:
		pushed[Vector2i(c.x, c.y - 1)] = true
	if dz_hi:
		pushed[Vector2i(c.x, c.y + 1)] = true
	if dx_lo and dz_lo and p.x + p.z < rad:
		pushed[Vector2i(c.x - 1, c.y - 1)] = true
	if dx_hi and dz_lo and rx + p.z < rad:
		pushed[Vector2i(c.x + 1, c.y - 1)] = true
	if dx_lo and dz_hi and p.x + rz < rad:
		pushed[Vector2i(c.x - 1, c.y + 1)] = true
	if dx_hi and dz_hi and rx + rz < rad:
		pushed[Vector2i(c.x + 1, c.y + 1)] = true
	for nc: Vector2i in pushed.keys():
		_scheduler.push(_FrameScheduler._LANE_EDIT, "light:nc:%d,%d" % [nc.x, nc.y],
			_streamer._block_light_job.bind(nc.x, nc.y))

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

func _set_seed(p_seed: int) -> void:
	_seed = p_seed

func _set_spawn_point(p: Vector3) -> void:
	_spawn_point = p

func _begin(p_seed: int, p_spawn: Vector3 = Vector3.ZERO) -> void:
	_live = true
	if has_meta(&"loaded_player_pos"):
		remove_meta(&"loaded_player_pos")
	if has_meta(&"loaded_frags"):
		remove_meta(&"loaded_frags")
	_columns.clear()
	_cols_ver += 1
	_NavScan.bind_world(self, _columns)
	_gen_warned.clear()
	_generating_on = false
	_seed = p_seed
	_spawn_point = p_spawn
	for arr in _ready_waiters.values():
		for w in arr:
			_fail_ready.call_deferred(w)
	_ready_waiters.clear()
	_pending_edits.clear()
	_containers.clear()
	_block_data.clear()
	_layer = &"overworld"
	_layers.clear()
	_AdvStats.reset()
	_StructureEngine.reset()
	if Mc.hooks != null:
		var st_cb := Mc.hooks.get_hook(&"rule")
		if st_cb.is_valid():
			_StructureEngine.prewarm(st_cb.call(&"structure_templates", {}))
	_light_cols.clear()
	_light_block.clear()
	_NightVision.reset()
	_unbind_advancements()
	_adv_subs = _AdvStats.bind_events()
	_ensure_atlas()
	_block_updates.clear()
	if _portal != null:
		_portal.clear()
	if _brewing != null:
		_brewing.clear()
	_fluid_engine.clear()
	_particles.clear()
	_outline.clear()
	if _redstone != null:
		_redstone.clear()
	if _bosses != null:
		_bosses.reset()
	if _raid != null:
		_raid.clear()
	_rng = null
	_sky_cell_set = false
	_ChunkView.lut_clear()
	if _weather != null:
		_weather.reset(p_seed)
	if _chunk_root == null:
		_chunk_root = Node3D.new()
		_chunk_root.name = "ChunkRoot"
		_chunk_root.process_mode = Node.PROCESS_MODE_PAUSABLE
		add_child(_chunk_root)
	for ch in _chunk_root.get_children():
		ch.free()
	_ensure_env()
	_ensure_sky_rig()
	_refresh_layer_env()
	_underwater = false
	_env.environment = _env_day

func _wait_generator_tasks() -> void:
	for g: Variant in _generators:
		if g != null and g.has_method(&"cancel_prefetch"):
			g.call(&"cancel_prefetch")

func _exit_tree() -> void:
	_wait_generator_tasks()

func _end() -> void:
	_live = false
	_wait_generator_tasks()
	if has_meta(&"loaded_player_pos"):
		remove_meta(&"loaded_player_pos")
	if has_meta(&"loaded_frags"):
		remove_meta(&"loaded_frags")
	_NavScan.invalidate_all()
	_RandomTick.reset_cache()
	var waiters := _ready_waiters.values()
	_ready_waiters.clear()
	for arr in waiters:
		for w in arr:
			w.fail()
	_columns.clear()
	_cols_ver += 1
	_gen_warned.clear()
	_generating_on = false
	_spawn_point = Vector3.ZERO
	_pending_edits.clear()
	_containers.clear()
	_block_data.clear()
	_layer = &"overworld"
	_layers.clear()
	_AdvStats.reset()
	_StructureEngine.reset()
	_light_cols.clear()
	_light_block.clear()
	_block_updates.clear()
	if _portal != null:
		_portal.clear()
	if _brewing != null:
		_brewing.clear()
	_fluid_engine.clear()
	_particles.clear()
	_outline.clear()
	if _redstone != null:
		_redstone.clear()
	if _bosses != null:
		_bosses.reset()
	if _raid != null:
		_raid.clear()
	_unbind_advancements()
	if _sky_rig != null:
		_sky_rig.free()
		_sky_rig = null
	if _weather != null:
		_weather.reset(0)
	_GameRules.reset()
	if _rain != null:
		_rain.visible = false
	_rng = null
	_underwater = false
	if _env != null:
		_env.environment = _env_day

func _unbind_advancements() -> void:
	if not _adv_subs.is_empty():
		_AdvStats.unbind_events(_adv_subs)
	_adv_subs = []

func register_generator(gen: RefCounted) -> void:
	_generators.append(gen)
	_gen_owner.append(_loading_id)
	_sorted_gens_n = -1

func _begin_pack(id: StringName) -> void:
	_loading_id = id

func _end_pack() -> void:
	_loading_id = &""

func _rollback(id: StringName) -> void:
	for i in range(_generators.size() - 1, -1, -1):
		if _gen_owner[i] == id:
			var g: Variant = _generators[i]
			if g != null and g.has_method(&"cancel_prefetch"):
				g.call(&"cancel_prefetch")
			_generators.remove_at(i)
			_gen_owner.remove_at(i)
	_sorted_gens_n = -1

func _gen_chunk(cx: int, cz: int, yield_cb: Callable = Callable(), task: RefCounted = null) -> RefCounted:
	if task == null:
		var c := Vector2i(cx, cz)
		task = _GenTask.new()
		task.c = c
		task.col = _Column.new(cx, cz)
		task.col.state = _Column._LOADING
		task.col.set_meta(_GEN_TASK_META, true)
		_columns[c] = task.col
		_cols_ver += 1
		_gen_warned.clear()
	task.yield_cb = yield_cb
	return _gen_run(task)

func _gen_run(task: RefCounted) -> RefCounted:
	var c: Vector2i = task.c
	var col: RefCounted = task.col
	if _columns.get(c) != col:
		return null
	var gens: Array = _sorted_generators()
	if not task.prefetched:
		task.prefetched = true
		for ge: Variant in gens:
			var gpre: RefCounted = (ge as Array)[0]
			if gpre.has_method("prefetch"):
				gpre.call("prefetch", c, self)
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
			if gen.has_method("stamps"):
				_StructureEngine.run(self, c, gen.call("stamps", c, self, task.rng))
			if gen.has_method("apply_step"):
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
				col.remove_meta(_GEN_TASK_META)
				col.state = _Column._GENERATED
				_generating_on = false
				return col
		if task.yield_cb.is_valid() and bool(task.yield_cb.call()):
			_generating_on = false
			return task
	return null

class _GenTask extends RefCounted:
	var c: Vector2i = Vector2i.ZERO
	var col: RefCounted = null
	var gi: int = 0
	var rng: RandomNumberGenerator = null
	var gstate: Dictionary = {}
	var hm_done: bool = false
	var prefetched: bool = false
	var yield_cb: Callable = Callable()
	func is_gen_task() -> bool:
		return true

func _sorted_generators() -> Array:
	var prof := _layer_profile()
	if prof == _sorted_gens_prof and _generators.size() == _sorted_gens_n:
		return _sorted_gens_cache
	var order: Array = []
	for i in range(_generators.size()):
		var g: RefCounted = _generators[i]
		if prof != "" and g.has_meta(&"profile") and String(g.get_meta(&"profile")) != prof:
			continue
		order.append([g, i])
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
	_sorted_gens_prof = prof
	_sorted_gens_n = _generators.size()
	_sorted_gens_cache = order
	return order

func _layer_profile() -> String:
	return _LayerDefs.profile(_layer)

func _stage_rank(gen: RefCounted) -> int:
	var st: Variant = gen.get("stage")
	if _STAGE_RANK.has(st):
		return _STAGE_RANK[st]
	return _STAGE_RANK.size()

func _recompute_heightmap(col: RefCounted) -> void:
	col.heightmap.fill(0)
	var done := PackedByteArray()
	done.resize(16 * 16)
	var rem: int = 16 * 16
	var secs: Array = col.sections
	for sy in range(_Column._SECTION_COUNT - 1, -1, -1):
		var sec = secs[sy]
		if sec == null or sec.non_air == 0:
			continue
		var ids: PackedByteArray = sec.ids
		var wy_base: int = sy * 16 + _WorldTopology._MIN_Y
		if ids.find(0) < 0:
			var top_v: int = wy_base + 16
			for xz in range(16 * 16):
				if done[xz] == 0:
					col.heightmap[xz] = top_v
			return
		for ly in range(15, -1, -1):
			var plane: int = ly * 16 * 16
			var wy_next: int = wy_base + ly + 1
			for xz in range(16 * 16):
				if done[xz] == 0 and ids[plane + xz] != 0:
					done[xz] = 1
					col.heightmap[xz] = wy_next
					rem -= 1
					if rem == 0:
						return

func _put_column(c: Vector2i, col) -> void:
	_live = true
	_columns[c] = col
	_cols_ver += 1

func _install_bridge() -> void:
	if _bridge != null:
		return
	var mode: String = str(ProjectSettings.get_setting("mc/world/bridge_mode", "auto"))
	if mode == "off":
		return
	if not OS.has_feature("web") and mode != "on":
		return
	var _Bridge := preload("res://mc_engine/internal/mesh_gen_bridge.gd")
	_bridge = _Bridge.new()
	_bridge.name = "MeshGenBridge"
	add_child(_bridge)
	_bridge.setup(self)

func _column_at(c: Vector2i):
	return _columns.get(c)
