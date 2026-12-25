extends McPack

const PROFILE := &"basement"
const SPAWN := Vector3(0.5, 56, 0.5)
const NOON := 6000
const WALK_TICKS := 2
const SAVE_IDLE_TICKS := 100
const SAVE_MAX_TICKS := 600
const FALL_Y := -40.0
const HOME_ATTEMPTS := 4
const MOB_CATEGORIES: Array[StringName] = [&"hostile", &"passive", &"neutral", &"ambient", &"aquatic"]
const _FlatGrass := preload("res://packs/basement/gen/flat_grass.gd")
const _Hall := preload("res://packs/basement/gen/basement_structure.gd")
const HOTBAR: Array[StringName] = [
	&"minecraft:iron_shovel", &"minecraft:oak_planks", &"minecraft:cobblestone",
	&"minecraft:stone_bricks", &"minecraft:glass", &"minecraft:glowstone",
	&"minecraft:white_wool", &"minecraft:yellow_wool", &"minecraft:oak_stairs",
]

var _active := false
var _fresh := false
var _save_slot := -1
var _walk_ticks := 0
var _dirty := false
var _dirty_since := 0
var _last_edit := 0
var _tick := 0
var _saving := false
var _homing := false

var _rule_handle := -1
var _prev_rule: Callable = Callable()
var _can_edit_handle := -1
var _prev_can_edit: Callable = Callable()
var _can_spawn_handle := -1
var _prev_can_spawn: Callable = Callable()

func _setup() -> void:
	_prev_rule = Mc.hooks.get_hook(&"rule")
	_rule_handle = Mc.hooks.set_hook(&"rule", _on_rule, -10)
	_prev_can_edit = Mc.hooks.get_hook(&"can_edit")
	_can_edit_handle = Mc.hooks.set_hook(&"can_edit", _on_can_edit, -10)
	_prev_can_spawn = Mc.hooks.get_hook(&"can_spawn")
	_can_spawn_handle = Mc.hooks.set_hook(&"can_spawn", _on_can_spawn, -10)
	Mc.world.register_generator(_FlatGrass.new())
	Mc.world.register_generator(_Hall.new())
	Mc.save.register_fragment(&"basement:state", _frag_save, _frag_load)
	Mc.input.register_action(&"basement_reset", [_key(KEY_R)])
	Mc.input.register_action(&"basement_home", [_key(KEY_H)])
	Mc.events.on(&"basement:session_begin", _on_session_begin)
	Mc.events.on(&"basement:session_end", _on_session_end)
	Mc.events.on(&"basement:home", go_home)
	Mc.events.on(&"world_started", _on_world_started)
	Mc.events.on(&"world_ended", _on_world_ended)
	Mc.events.on(&"block_edited", _on_block_edited)
	Mc.events.on(&"entity_spawned", _on_entity_spawned)
	Mc.clock.tick.connect(_on_tick)

func _teardown() -> void:
	_active = false
	_fresh = false
	for h in [_rule_handle, _can_edit_handle, _can_spawn_handle]:
		if h > 0:
			Mc.hooks.reset(h)
	_rule_handle = -1
	_can_edit_handle = -1
	_can_spawn_handle = -1
	Mc.events.off_all(self)
	if Mc.clock.tick.is_connected(_on_tick):
		Mc.clock.tick.disconnect(_on_tick)

func _key(code: Key) -> InputEventKey:
	var ev := InputEventKey.new()
	ev.physical_keycode = code
	return ev

func is_active() -> bool:
	return _active

func _on_session_begin(slot: int) -> void:
	_save_slot = slot
	_active = true
	_fresh = not Mc.save.has(slot)
	_dirty = false
	_walk_ticks = 0

func _on_session_end() -> void:
	_active = false
	_dirty = false

func _on_world_ended() -> void:
	_active = false
	_dirty = false
	_homing = false

func _on_rule(name: StringName, default: Variant) -> Variant:
	if _active and Mc.world.current_layer() == &"overworld":
		match name:
			&"worldgen_profile":
				return PROFILE
			&"do_daylight_cycle", &"do_weather_cycle":
				return false
			&"creative_double_jump_ticks":
				if _walk_ticks > 0:
					return 0
	if _prev_rule.is_valid():
		return _prev_rule.call(name, default)
	return default

func _on_can_edit(kind: StringName, pos: Vector3i, state: McBlockState, player) -> bool:
	if _active and pos.y <= 0 and (kind == &"player_break" or kind == &"player_place"):
		return false
	if _prev_can_edit.is_valid():
		return _prev_can_edit.call(kind, pos, state, player)
	return true

func _on_can_spawn(def: McEntityDef, pos: Vector3, ctx: Dictionary) -> bool:
	if _active:
		return false
	if _prev_can_spawn.is_valid():
		return _prev_can_spawn.call(def, pos, ctx)
	return false

func _on_world_started(_seed: int, _slot: int) -> void:
	if not _active:
		return
	var p: McPlayer = Mc.game.player
	if p == null or not is_instance_valid(p):
		return
	Mc.clock.set_time_of_day(NOON)
	var settled := await _settle_spawn()
	if settled:
		p.teleport(SPAWN)
		p.rotation.y = 0.0
		_walk_ticks = WALK_TICKS
	await _ready_area()
	if not _active or Mc.game.player != p or not is_instance_valid(p):
		return
	if _fresh:
		_fresh = false
		_prefill(p)
	Mc.events.emit(&"basement:spawn_settled", [])

func _settle_spawn() -> bool:
	var chunk := Mc.world.chunk_of(Vector3i(0, 56, 0))
	for attempt in range(HOME_ATTEMPTS):
		Mc.world.stream_around(SPAWN, _view_radius())
		if not await Mc.world.ready_at(SPAWN):
			await Mc.clock.tick
			if not _active:
				return false
			continue
		if Mc.world.is_loaded(chunk):
			return true
	return false

func _ready_area() -> void:
	var r := mini(2, _view_radius())
	var center: Vector2i = Mc.world.chunk_of(Vector3i(SPAWN))
	var pending := [(2 * r + 1) * (2 * r + 1)]
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var c: Vector2i = center + Vector2i(dx, dz)
			Mc.world.ready_at(Vector3((c.x << 4) + 8, 56, (c.y << 4) + 8)).connect(
				func(_ok: bool) -> void:
					pending[0] -= 1)
	while pending[0] > 0 and _active:
		await Mc.clock.tick

func _on_tick(n: int) -> void:
	_tick = n
	if not _active:
		return
	if _walk_ticks > 0:
		_walk_ticks -= 1
	var p: McPlayer = Mc.game.player
	if p != null and is_instance_valid(p) and not _homing and p.global_position.y < FALL_Y:
		go_home()
	if _dirty and not _saving and (n - _last_edit >= SAVE_IDLE_TICKS or n - _dirty_since >= SAVE_MAX_TICKS):
		_save()

func _on_entity_spawned(e: McEntity) -> void:
	if not _active or e == null or not is_instance_valid(e) or e.def == null:
		return
	if MOB_CATEGORIES.has(e.def.category):
		e.despawn(false)

func go_home() -> void:
	if _homing or not _active:
		return
	_homing = true
	var p: McPlayer = Mc.game.player
	if p != null and is_instance_valid(p):
		if Mc.world.current_layer() != &"overworld":
			Mc.world.switch_layer(&"overworld")
		if await _settle_spawn() and _active and Mc.game.player == p and is_instance_valid(p):
			p.teleport(SPAWN)
			p.rotation.y = 0.0
	_homing = false

func _view_radius() -> int:
	return int(ProjectSettings.get_setting("mc/world/view_radius_chunks", 6))

func _prefill(p: McPlayer) -> void:
	for i in range(HOTBAR.size()):
		var count := 1 if i == 0 else 64
		p.inventory.set_slot(i, Mc.items.stack(HOTBAR[i], count))

func _on_block_edited(_pos: Vector3i, _old, _new, cause: StringName) -> void:
	if not _active or cause == &"generation":
		return
	if not _dirty:
		_dirty_since = _tick
	_dirty = true
	_last_edit = _tick

func _save() -> void:
	_dirty = false
	_saving = true
	await Mc.save.save(_save_slot)
	_saving = false

func _frag_save() -> Dictionary:
	return {"v": 1}

func _frag_load(_data: Dictionary, _version: int) -> bool:
	return true
