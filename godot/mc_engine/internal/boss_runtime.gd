extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Bosses := preload("res://mc_engine/internal/elytra_bosses.gd")
const _AdvStats := preload("res://mc_engine/internal/advancements_stats.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _DRIVE := &"mc:drive"
const _IMMUNE := &"mc:damage_immune"
const _PROJ_IMMUNE := &"mc:projectile_immune"
const _STATE := "boss"
const _SPOTS := "spots"

const _UP: Vector3i = Vector3i(0, 1, 0)
const _X: Vector3i = Vector3i(1, 0, 0)
const _Z: Vector3i = Vector3i(0, 0, 1)
const _CELL_MID: Vector3 = Vector3(0.5, 0, 0.5)
const _NONE: Vector3 = Vector3.INF

var _world = null

var _subs: Array[int] = []

var _dragons: Dictionary = {}

var _withers: Dictionary = {}

var _cooldowns: Dictionary = {}

var _layer_ticks: int = 0

var _dragon_defeated: bool = false

func _init(p_world = null) -> void:
	_world = p_world

func clear() -> void:
	_unbind()
	_dragons.clear()
	_withers.clear()
	_cooldowns.clear()
	_layer_ticks = 0

func reset() -> void:
	clear()
	_dragon_defeated = false

func snapshot() -> Dictionary:
	return {"dragon_defeated": _dragon_defeated}

func restore(data: Variant, _version: int) -> bool:
	var v: Variant = (data as Dictionary).get("dragon_defeated", false) if data is Dictionary else false
	_dragon_defeated = v is bool and bool(v)
	return true

func dragon_count() -> int:
	return _live_count(_dragons)

func wither_count() -> int:
	return _live_count(_withers)

func on_edit(pos: Vector3i, st: McBlockState) -> void:
	if _world == null or st == null or st.is_air():
		return
	var cfg := _kind(_cfg(), &"wither")
	var skull := _rule_id(cfg, &"skull_block")
	if skull == &"" or st.def_id != skull:
		return
	_ensure_bound()
	var soils: Array = []
	var soils_v: Variant = cfg.get("soul_blocks", [])
	if soils_v is Array:
		soils = soils_v
	for axis: Vector3i in [_X, _Z]:
		for mid: Vector3i in [_UP + axis, _UP * 2 + axis, _UP + axis * 2]:
			var base := pos - mid
			for soil_v: Variant in soils:
				var soil := StringName(String(soil_v))
				var cells: Array[Vector3i] = _Bosses.detect_wither_pattern(base, soil, skull)
				if cells.is_empty():
					continue
				_summon_wither(base + axis, cells, cfg)
				return

func process_tick() -> void:
	if _world == null or Mc.events == null or Mc.entities == null:
		return
	_ensure_bound()
	_layer_ticks += 1
	var cfg := _cfg()
	if cfg.is_empty():
		return
	if _layer_ticks == 1:
		_adopt_all(cfg)
	_ensure_dragon(cfg)
	var dcfg := _kind(cfg, &"dragon")
	for ent_v: Variant in _dragons.keys():
		if not _alive(ent_v):
			_dragons.erase(ent_v)
			_cooldowns.erase(ent_v)
			continue
		var ent := ent_v as McEntity
		_tick_dragon(ent, _dragons[ent_v], dcfg)
	var wcfg := _kind(cfg, &"wither")
	for ent_v: Variant in _withers.keys():
		if not _alive(ent_v):
			_withers.erase(ent_v)
			_cooldowns.erase(ent_v)
			continue
		var ent := ent_v as McEntity
		_tick_wither(ent, _withers[ent_v], wcfg)

func _ensure_bound() -> void:
	if Mc.events == null or not _subs.is_empty():
		return
	_subs.append(Mc.events.on(&"entity_spawned", _on_spawned))
	_subs.append(Mc.events.on(&"entity_died", _on_died))
	_subs.append(Mc.events.on(&"layer_changed", _on_layer_changed))

func _unbind() -> void:
	if Mc.events != null:
		for id in _subs:
			Mc.events.off(id)
	_subs.clear()

static func _cfg() -> Dictionary:
	var v: Variant = _Rule.value(&"bosses")
	return v if v is Dictionary else {}

static func _kind(cfg: Dictionary, kind: StringName) -> Dictionary:
	var v: Variant = cfg.get(String(kind), null)
	return v if v is Dictionary else {}

static func _rule_id(src: Dictionary, key: StringName) -> StringName:
	var v: Variant = src.get(String(key), null)
	if (v is String or v is StringName) and String(v) != "":
		return StringName(String(v))
	return &""

static func _num(src: Dictionary, key: StringName) -> float:
	var v: Variant = src.get(String(key), null)
	return float(v) if (v is float or v is int) else float(0)

static func _alive(ent: Variant) -> bool:
	return is_instance_valid(ent) and ent is McEntity and (ent as McEntity).health > 0

static func _toward(from: Vector3, goal: Vector3, arrive: float) -> Vector3:
	var to := goal - from
	return to.normalized() if to.length() > arrive else Vector3.ZERO

func _live_count(table: Dictionary) -> int:
	var n := 0
	for ent_v: Variant in table:
		if _alive(ent_v):
			n += 1
	return n

func _cool(ent: McEntity) -> int:
	return int(_cooldowns.get(ent, 0))

func _player() -> McPlayer:
	if Mc.game == null:
		return null
	var pl: McPlayer = Mc.game.player
	if pl == null or not is_instance_valid(pl) or pl.health <= 0:
		return null
	return pl

func _state_of(ent: McEntity) -> Dictionary:
	var v: Variant = ent.data.get(_STATE, null)
	return v if v is Dictionary else {}

func _on_spawned(ent: McEntity) -> void:
	_adopt_one(ent, _cfg())

func _on_layer_changed(_prev: StringName, _id: StringName) -> void:
	_layer_ticks = 0

func _adopt_all(cfg: Dictionary) -> void:
	if cfg.is_empty() or Mc.entities == null:
		return
	for ent in Mc.entities.all():
		_adopt_one(ent, cfg)

func _adopt_one(ent: McEntity, cfg: Dictionary) -> void:
	if not _alive(ent) or ent.def == null or _dragons.has(ent) or _withers.has(ent):
		return
	if ent.def.id == _rule_id(_kind(cfg, &"dragon"), &"def"):
		_adopt_dragon(ent)
	elif ent.def.id == _rule_id(_kind(cfg, &"wither"), &"def"):
		_adopt_wither(ent)

func _adopt_dragon(ent: McEntity) -> void:
	var state := _state_of(ent)
	if state.is_empty():
		state = _Bosses.create_dragon(ent.global_position, [] as Array[Vector3])
	if not (state.get("center", null) is Vector3):
		state["center"] = ent.global_position
	if not state.has("angle"):
		state["angle"] = float(0)
	if not state.has(_SPOTS):
		state[_SPOTS] = []
	ent.data[_STATE] = state
	ent.data[_DRIVE] = true
	_dragons[ent] = state

func _adopt_wither(ent: McEntity) -> void:
	var state := _state_of(ent)
	if state.is_empty():
		state = _Bosses.create_wither()
	ent.data[_STATE] = state
	ent.data[_DRIVE] = true
	ent.data[_IMMUNE] = int(state.get("invuln_ticks", 0)) > 0
	_withers[ent] = state

func _tick_dragon(ent: McEntity, state: Dictionary, cfg: Dictionary) -> void:
	var before := ent.health
	state["hp"] = before
	_sync_crystals(state, cfg)
	_spawn_pending_crystals(state, cfg)
	var pl := _player()
	var aim: Vector3 = pl.global_position if pl != null else ent.global_position
	_Bosses.step_dragon(state, aim)
	var after := float(state.get("hp", 0))
	if after > before:
		ent.heal(after - before)
	var phase := StringName(String(state.get("phase", &"circling")))
	var center_v: Variant = state.get("center", ent.global_position)
	var center: Vector3 = center_v if center_v is Vector3 else ent.global_position
	var goal := center + Vector3(0, _num(cfg, &"perch_height"), 0)
	if phase == &"circling":
		var angle := float(state.get("angle", float(0))) + _num(cfg, &"angle_step")
		state["angle"] = angle
		goal = center + Vector3(cos(angle), 0, sin(angle)) * _num(cfg, &"orbit_radius") \
			+ Vector3(0, _num(cfg, &"orbit_height"), 0)
	elif phase == &"strafing":
		goal = aim
	ent.data["wish3d"] = _toward(ent.global_position, goal, _num(cfg, &"arrive_dist"))
	if pl == null or phase != &"strafing":
		return
	var cd := _cool(ent)
	if cd > 0:
		_cooldowns[ent] = cd - 1
	elif ent.global_position.distance_to(aim) <= _num(cfg, &"attack_range"):
		pl.damage(_num(cfg, &"attack_damage"), {"kind": &"attack", "attacker": ent})
		pl.knockback(Vector3(0, _num(cfg, &"attack_knockback"), 0))
		_cooldowns[ent] = maxi(int(_num(cfg, &"attack_cooldown")), 1)

func _sync_crystals(state: Dictionary, cfg: Dictionary) -> void:
	var cid := _rule_id(cfg, &"crystal")
	var found: Array[Vector3] = []
	if cid != &"" and Mc.entities != null:
		var reach := _num(cfg, &"orbit_radius") * 2
		var center_v: Variant = state.get("center", Vector3.ZERO)
		for other in Mc.entities.all():
			if not _alive(other) or other.def == null or other.def.id != cid:
				continue
			if other.global_position.distance_to(center_v) > reach:
				continue
			found.append(other.global_position)
	state["crystals"] = found
	var bound: Variant = state.get("bound_crystal", null)
	if bound is Vector3:
		state["bound_done"] = true
	elif not bool(state.get("bound_done", false)) and not found.is_empty():
		state["bound_crystal"] = found[0]
		state["bound_done"] = true

func _spawn_pending_crystals(state: Dictionary, cfg: Dictionary) -> void:
	if _layer_ticks % 20 != 0:
		return
	var cid := _rule_id(cfg, &"crystal")
	var spots: Array = state.get(_SPOTS, [])
	if cid == &"" or spots.is_empty() or Mc.entities == null:
		return
	for spot_v: Variant in spots:
		var spot: Array = spot_v
		if bool(spot[2]):
			continue
		var at := _top_spot(int(spot[0]), int(spot[1]))
		if at == _NONE:
			continue
		if _alive(Mc.entities.spawn(cid, at, {"persistent": true})):
			spot[2] = true
	state[_SPOTS] = spots

func _tick_wither(ent: McEntity, state: Dictionary, cfg: Dictionary) -> void:
	var before := ent.health
	state["hp"] = before
	_Bosses.step_wither(state)
	var after := float(state.get("hp", 0))
	if after > before:
		ent.heal(after - before)
	var charging := int(state.get("invuln_ticks", 0)) > 0
	ent.data[_IMMUNE] = charging
	ent.data[_PROJ_IMMUNE] = bool(state.get("armored", false))
	if bool(state.get("spawn_boom", false)):
		state["spawn_boom"] = false
		var power := _num(cfg, &"spawn_power")
		if power > 0:
			_world.explode(ent.global_position + Vector3(0, 1.0, 0), power, ent)
	var pl := _player()
	var wish := Vector3.ZERO
	if pl != null and not charging:
		var to := pl.global_position - ent.global_position
		if Vector2(to.x, to.z).length() > _num(cfg, &"keep_dist"):
			wish = (pl.global_position + Vector3(0, _num(cfg, &"hover_height"), 0)
				- ent.global_position).normalized()
		var cd := _cool(ent)
		if cd > 0:
			_cooldowns[ent] = cd - 1
		elif ent.def != null and to.length() <= ent.def.follow_range:
			_shoot(ent, cfg, pl.global_position + Vector3(0, 1.0, 0))
			_cooldowns[ent] = maxi(int(_num(cfg, &"skull_cooldown")), 1)
	ent.data["wish3d"] = wish

func _shoot(ent: McEntity, cfg: Dictionary, at: Vector3) -> void:
	var skull_id := _rule_id(cfg, &"skull")
	var speed := _num(cfg, &"skull_speed")
	if skull_id == &"" or speed <= 0:
		return
	var from := ent.global_position + Vector3(0, 1.0, 0)
	var dir := at - from
	if dir.is_zero_approx():
		return
	dir = dir.normalized()
	var skull: McEntity = Mc.entities.spawn(skull_id, from, {
		"owner": ent,
		"damage": _num(cfg, &"skull_damage"),
		"no_stick": true,
		"gravity": float(0),
	})
	if skull == null:
		return
	var effect := _rule_id(cfg, &"skull_effect")
	var ticks := int(_num(cfg, &"skull_effect_ticks"))
	if effect != &"" and ticks > 0:
		skull.data["effects"] = [{"id": effect, "duration": ticks, "amplifier": 0}]
	skull.launch(dir * speed * 20)

func _summon_wither(mid: Vector3i, cells: Array[Vector3i], cfg: Dictionary) -> void:
	for cell: Vector3i in cells:
		_world.edit(cell, McBlockState.new(), &"pack")
	var wither_id := _rule_id(cfg, &"def")
	if wither_id == &"" or Mc.entities == null:
		return
	var ent: McEntity = Mc.entities.spawn(wither_id, Vector3(mid) + _CELL_MID,
		{"persistent": true, _DRIVE: true})
	if ent != null:
		_adopt_wither(ent)

func _on_died(ent: McEntity, _cause: StringName) -> void:
	if ent == null or not is_instance_valid(ent) or ent.def == null:
		return
	var cfg := _cfg()
	if cfg.is_empty():
		return
	if _dragons.has(ent):
		var state: Dictionary = _dragons[ent]
		_Bosses.damage_dragon(state, float(state.get("hp", 0)) + 1.0)
		if not _dragon_defeated:
			_dragon_defeated = true
			var at := ent.global_position
			var cell := Vector3i(at.floor())
			if _ground(cell.x, cell.y, cell.z) <= _Topo._MIN_Y:
				at = state["center"]
			_build_exit(at, _kind(cfg, &"dragon"))
			_record(_kind(cfg, &"dragon"), ent)
		_dragons.erase(ent)
		_cooldowns.erase(ent)
		return
	if _withers.has(ent):
		_record(_kind(cfg, &"wither"), ent)
		_withers.erase(ent)
		_cooldowns.erase(ent)
		return
	if ent.def.id != _rule_id(_kind(cfg, &"dragon"), &"crystal"):
		return
	var at := ent.global_position
	for dragon_v: Variant in _dragons.keys():
		if not _alive(dragon_v):
			continue
		var dragon := dragon_v as McEntity
		var state: Dictionary = _dragons[dragon_v]
		var idx := _crystal_index_of(state, at)
		if idx < 0:
			continue
		state["hp"] = dragon.health
		var before := float(state["hp"])
		_Bosses.destroy_crystal(state, idx)
		var blast := before - float(state.get("hp", 0))
		if blast > 0:
			dragon.damage(blast, {"kind": &"magic", "pierce": true})

func _record(cfg: Dictionary, ent: McEntity) -> void:
	var stat := _rule_id(cfg, &"stat")
	if stat == &"":
		return
	var who: Variant = ent.data.get("hurt_by", null)
	_AdvStats._record(&"custom", stat, 1, who if is_instance_valid(who) and who is McPlayer else null)

func _crystal_index_of(state: Dictionary, at: Vector3) -> int:
	var crystals: Array = state.get("crystals", [])
	for i in range(crystals.size()):
		var v: Variant = crystals[i]
		if v is Vector3 and (v as Vector3).distance_to(at) < 1.0:
			return i
	return -1

func _build_exit(at: Vector3, cfg: Dictionary) -> void:
	var base_id := _rule_id(cfg, &"exit_block")
	if base_id == &"" or not Mc.blocks.has(base_id):
		return
	var x := int(floor(at.x))
	var z := int(floor(at.z))
	if not _world.is_loaded(_world.chunk_of(Vector3i(x, 0, z))):
		return
	var y := _ground(x, int(floor(at.y)), z)
	if y <= _Topo._MIN_Y:
		return
	var base: McBlockState = Mc.blocks.state(base_id)
	var portal_id := _rule_id(cfg, &"portal_block")
	var portal: McBlockState = Mc.blocks.state(portal_id) if Mc.blocks.has(portal_id) else null
	var egg_id := _rule_id(cfg, &"egg_block")
	var egg: McBlockState = Mc.blocks.state(egg_id) if Mc.blocks.has(egg_id) else null
	y += 1
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			_world.edit(Vector3i(x + dx, y, z + dz), base, &"pack")
			if (dx != 0 or dz != 0) and portal != null:
				_world.edit(Vector3i(x + dx, y + 1, z + dz), portal, &"pack")
	_world.edit(Vector3i(x, y + 1, z), base, &"pack")
	if egg != null:
		_world.edit(Vector3i(x, y + 2, z), egg, &"pack")

func _ensure_dragon(cfg: Dictionary) -> void:
	var dcfg := _kind(cfg, &"dragon")
	var dragon_id := _rule_id(dcfg, &"def")
	if dragon_id == &"" or dragon_count() > 0:
		return
	if _dragon_defeated:
		return
	if _rule_id(dcfg, &"layer") != _world.current_layer():
		return
	if _layer_ticks < maxi(int(_num(dcfg, &"spawn_delay")), 1):
		return
	var entry_v: Variant = _Rule.value(&"end_entry")
	if not (entry_v is Array) or (entry_v as Array).size() < 3:
		return
	var entry: Array = entry_v
	var ax := int(entry[0])
	var az := int(entry[2])
	if not _world.is_loaded(_world.chunk_of(Vector3i(ax, 0, az))):
		return
	var ay := _ground(ax, int(entry[1]), az)
	if ay <= _Topo._MIN_Y:
		return
	var ring_v: Variant = dcfg.get("crystal_ring", {})
	var ring: Dictionary = ring_v if ring_v is Dictionary else {}
	var cx := ax
	var cz := az
	var ring_at: Variant = ring.get("center", null)
	if ring_at is Array and (ring_at as Array).size() >= 2:
		var ring_xy: Array = ring_at
		cx = int(ring_xy[0])
		cz = int(ring_xy[1])
	var center := Vector3(float(cx), float(ay + 1), float(cz)) + _CELL_MID
	var cid := _rule_id(dcfg, &"crystal")
	var crystals: Array[Vector3] = []
	var spots: Array = []
	var n := int(_num(ring, &"count"))
	var radius := _num(ring, &"radius")
	for i in range(n):
		var ang := TAU * float(i) / float(n)
		var px := cx + roundi(radius * cos(ang))
		var pz := cz + roundi(radius * sin(ang))
		var done := false
		var at := _top_spot(px, pz)
		if at != _NONE and cid != &"" and Mc.entities != null \
				and _alive(Mc.entities.spawn(cid, at, {"persistent": true})):
			crystals.append(at)
			done = true
		spots.append([px, pz, done])
	var state := _Bosses.create_dragon(center, crystals)
	state[_SPOTS] = spots
	var spawn_data := {"persistent": true, _STATE: state}
	var scale := _num(dcfg, &"speed_scale")
	if scale > 0:
		spawn_data["ai_move_speed_scale"] = scale
	Mc.entities.spawn(dragon_id, center + Vector3(0, _num(dcfg, &"orbit_height"), 0), spawn_data)

func _top_spot(x: int, z: int) -> Vector3:
	var y := _ground(x, _Topo._MIN_Y + _Topo._WORLD_H - 1, z)
	if y <= _Topo._MIN_Y:
		return _NONE
	return Vector3(float(x), float(y + 1), float(z)) + _CELL_MID

func _ground(x: int, y0: int, z: int) -> int:
	if not _world.is_loaded(_world.chunk_of(Vector3i(x, 0, z))):
		return _Topo._MIN_Y - 1
	var y := mini(y0, _Topo._MIN_Y + _Topo._WORLD_H - 1)
	while y > _Topo._MIN_Y:
		var st: McBlockState = _world.get_block(Vector3i(x, y, z))
		if st != null and not st.is_air():
			var d: McBlockDef = st.def()
			if d == null or not d.is_replaceable:
				return y
		y -= 1
	return _Topo._MIN_Y - 1
