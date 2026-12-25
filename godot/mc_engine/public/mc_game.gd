class_name McGame
extends Node

const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _SaveStatus := preload("res://mc_engine/internal/save_status.gd")
const _PlayerScene := preload("res://mc_engine/public/mc_player.tscn")

var _scheduler = null
var _streamer = null
var _walk_budget: int = 0

var _current_slot: int = -1

var _game_mode: StringName = &"survival"

var _loaded_from_slot: bool = false

var _radius: int = 0
var _last_chunk: Vector2i = Vector2i.ZERO
var _has_last_chunk: bool = false

var _ready_radius: int = 0

var _start_run: int = 0

var _spawn_rng: RandomNumberGenerator = null

var player: McPlayer = null

func _on_follow_tick(_n: int) -> void:
	if _radius <= 0 or Mc.world == null or Mc.world.spawn_point == Vector3.ZERO \
			or player == null or not is_instance_valid(player) or player._dead:
		return
	var c: Vector2i = _Topology.chunk_of(_Topology.floor_pos(player.global_position))
	if _has_last_chunk and c == _last_chunk:
		return
	_last_chunk = c
	_has_last_chunk = true
	Mc.world.stream_around(player.global_position, _radius)

func _on_player_respawned(_pl) -> void:
	_has_last_chunk = false
	if _radius <= 0 or Mc.world == null or Mc.world.spawn_point == Vector3.ZERO \
			or player == null or not is_instance_valid(player):
		return
	Mc.world.stream_around(player.global_position, _radius)

func _init() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Mc.clock.tick.connect(_on_autosave_tick)
	Mc.clock.tick.connect(_on_follow_tick)
	Mc.clock.tick.connect(_spawn_tick)
	Mc.events.on(&"player_respawned", _on_player_respawned)

func start_world(opts: Dictionary = {}) -> Signal:
	var shot := _OneShot.new()
	_start_run += 1
	_do_start(opts, shot, _start_run)
	return shot.done

func end_world(save := true) -> Signal:
	var shot := _OneShot.new()
	_do_end.call_deferred(save, shot)
	return shot.done

func pause() -> void:
	get_tree().paused = true

func resume() -> void:
	get_tree().paused = false

func is_paused() -> bool:
	return get_tree().paused

func _save_and_quit() -> void:
	resume()
	await end_world(true)

func _abandon_stale_start(run: int, shot) -> bool:
	if run == _start_run:
		return false
	shot.fail()
	return true

func _do_start(opts: Dictionary, shot, run: int) -> void:
	var s: int = int(opts.get("seed", 0))
	var slot: int = int(opts.get("save_slot", -1))
	var radius: int = int(opts.get("view_radius", -1))
	if radius < 0:
		radius = _default_radius()
	var ready_radius: int = int(opts.get("ready_radius", -1))
	if ready_radius < 0:
		ready_radius = mini(2, radius)
	_ready_radius = clampi(ready_radius, 0, radius)
	var prev_slot := _current_slot
	var prev_loaded := _loaded_from_slot
	_current_slot = slot
	_ensure_scheduler()
	var loaded := slot >= 0 and Mc.save != null and Mc.save.has(slot)
	_loaded_from_slot = loaded
	_game_mode = StringName(String(opts.get("game_mode", &"survival")))
	if loaded:
		if not Mc.save.load(slot):
			push_warning("McGame：slot %d 存档读不出，拒绝进入（原文件保留）" % slot)
			_current_slot = prev_slot
			_loaded_from_slot = prev_loaded
			_SaveStatus.enter_failed(slot)
			await get_tree().process_frame
			shot.fail()
			return
	else:
		Mc.clock.tick_count = 0
		Mc.clock.time_of_day = 0
		Mc.world._begin(s)
	_walk_budget = _scheduler.budget_usec
	_scheduler.set_budget_usec(_scheduler.loading_budget_usec)
	_radius = radius
	_ensure_spawn_rng().seed = hash([Mc.world.seed, &"spawn"])
	var entry_pos: Vector3 = Mc.world.spawn_point
	if loaded:
		if Mc.world.has_meta(&"loaded_player_pos"):
			var lp_v: Variant = Mc.world.get_meta(&"loaded_player_pos")
			if lp_v is Vector3:
				entry_pos = lp_v
		Mc.world.stream_around(entry_pos, radius)
		await Mc.world.ready_at(entry_pos)
		if _abandon_stale_start(run, shot):
			return
	else:
		var cand := Vector3(0.5, 0, 0.5)
		var found := false
		for attempt in range(8):
			Mc.world.stream_around(cand, radius)
			await Mc.world.ready_at(cand)
			if _abandon_stale_start(run, shot):
				return
			var p := _find_spawn(cand, radius)
			if p != Vector3.ZERO:
				Mc.world._set_spawn_point(p)
				found = true
				Mc.world.stream_around(Mc.world.spawn_point, radius)
				break
			cand.x += 96
		if not found:
			Mc.world._set_spawn_point(Vector3(0.5, 80, 0.5))
			Mc.world.stream_around(Mc.world.spawn_point, radius)
			await Mc.world.ready_at(Mc.world.spawn_point)
			if _abandon_stale_start(run, shot):
				return
		entry_pos = Mc.world.spawn_point
	await Mc.world.ready_at(entry_pos)
	if _abandon_stale_start(run, shot):
		return
	if not await _wait_area_ready(entry_pos, _ready_radius, run):
		shot.fail()
		return
	_spawn_player(entry_pos)
	Mc.hud._on_world_started()
	Mc.events.emit(&"world_started", [Mc.world.seed, _current_slot])
	_scheduler.set_budget_usec(_walk_budget)
	shot.ok()

func _spawn_player(pos: Vector3 = Vector3.INF) -> void:
	var target: Vector3 = pos if pos.is_finite() else Mc.world.spawn_point
	if player != null and is_instance_valid(player):
		player.teleport(target)
		return
	player = _PlayerScene.instantiate() as McPlayer
	player._game_mode = _game_mode
	player.name = "Player"
	Mc.world.add_child(player)
	player.global_position = target

func set_view_radius(radius: int) -> void:
	_radius = maxi(radius, 1)
	if Mc.world == null or Mc.world.spawn_point == Vector3.ZERO:
		return
	var pos: Vector3 = Mc.world.spawn_point
	if player != null and is_instance_valid(player):
		pos = player.global_position
	Mc.world.stream_around(pos, _radius)

func _default_radius() -> int:
	var cfg_setting: int = _Settings_view_distance()
	if cfg_setting > 0:
		return cfg_setting
	var cfg: int = int(ProjectSettings.get_setting("mc/world/view_radius_chunks", -1))
	if cfg >= 0:
		return cfg
	return 6 if OS.has_feature("web") else 8

func _Settings_view_distance() -> int:
	return (load("res://mc_engine/internal/settings.gd") as GDScript).view_distance()

func _find_spawn(cand: Vector3, radius: int) -> Vector3:
	var cc := _Topology.chunk_of(_Topology.floor_pos(cand))
	for r in range(radius):
		for cell: Vector2i in _ring(r):
			var c := Vector2i(cc.x + cell.x, cc.y + cell.y)
			var col = Mc.world._column_at(c)
			if col == null or col.state < _Column._GENERATED:
				continue
			var h: int = col.heightmap[8 + 16 * 8]
			if h < 63:
				continue
			var wx: int = (c.x << 4) + 8
			var wz: int = (c.y << 4) + 8
			var st := Mc.world.get_block(Vector3i(wx, h - 1, wz))
			if Mc.blocks.get_def(st.def_id).is_fluid:
				continue
			return Vector3(wx + 0.5, h, wz + 0.5)
	return Vector3.ZERO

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

func _wait_area_ready(center: Vector3, radius: int, run: int) -> bool:
	var cc := _Topology.chunk_of(_Topology.floor_pos(center))
	for guard in range(3600):
		var all := true
		for dx in range(-radius, radius + 1):
			for dz in range(-radius, radius + 1):
				var col = Mc.world._column_at(Vector2i(cc.x + dx, cc.y + dz))
				if col == null or col.state < _Column._READY:
					all = false
					break
			if not all:
				break
		if all:
			return true
		await get_tree().process_frame
		if run != _start_run:
			return false
	push_warning("McGame：出生区 3600 帧未全 READY，超时放行（中心 %s）" % cc)
	return true

func _ensure_scheduler() -> void:
	if _scheduler != null:
		return
	_scheduler = _FrameScheduler.new()
	_scheduler.name = "FrameScheduler"
	_scheduler.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_scheduler)
	_streamer = _Streamer.new()
	_streamer.name = "Streamer"
	_streamer.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_streamer)
	_streamer.attach(Mc.world, _scheduler)
	Mc.world._scheduler = _scheduler
	Mc.world._streamer = _streamer

func _on_autosave_tick(n: int) -> void:
	if _current_slot < 0 or Mc.save == null or Mc.world._columns.is_empty():
		return
	var interval := int(_Rule.value(&"autosave_interval_ticks"))
	if interval <= 0 or n % interval != 0:
		return
	Mc.save.save(_current_slot)

func _spawn_tick(_n: int) -> void:
	if _radius <= 0 or player == null or not is_instance_valid(player):
		return
	_SpawnEngine.tick(Mc.world, player, _ensure_spawn_rng())

func _ensure_spawn_rng() -> RandomNumberGenerator:
	if _spawn_rng == null:
		_spawn_rng = RandomNumberGenerator.new()
		_spawn_rng.seed = hash([Mc.world.seed, &"spawn"])
	return _spawn_rng

func _do_end(save: bool, shot) -> void:
	if Mc.events != null:
		Mc.events.emit(&"mc:hud_close_all", [])
	if save and Mc.save != null and _current_slot >= 0:
		var saved: bool = await Mc.save.save(_current_slot)
		if not saved:
			shot.ok(false)
			return
	_start_run += 1
	if Mc.hud != null:
		Mc.hud._on_world_ended()
	_current_slot = -1
	_loaded_from_slot = false
	_has_last_chunk = false
	_radius = 0
	_ready_radius = 0
	if player != null and is_instance_valid(player):
		player.free()
	player = null
	if _streamer != null:
		_streamer.teardown()
	if _scheduler != null:
		_scheduler.clear()
	Mc.world._end()
	Mc.events.emit(&"world_ended", [])
	shot.ok()
