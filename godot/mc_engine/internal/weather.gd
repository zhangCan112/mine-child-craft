extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")

static var current: StringName = &"clear"

var _state: StringName = &"clear"
var _age: int = 0
var _ticks: int = 0
var _rng: RandomNumberGenerator = null
var _rain: GPUParticles3D = null
var _has_cam_cell: bool = false
var _cam_cell: Vector3i = Vector3i.ZERO
var _cam_exposed_cached: bool = false
var _cam_cell_tick: int = -1

func reset(world_seed: int) -> void:
	_state = &"clear"
	current = &"clear"
	_age = 0
	_ticks = 0
	_rng = RandomNumberGenerator.new()
	_rng.seed = hash([world_seed, &"weather"])
	_has_cam_cell = false
	_cam_cell_tick = -1
	if _rain != null:
		_rain.visible = false
		_rain.emitting = false

func attach_rain(node: GPUParticles3D) -> void:
	_rain = node

func snapshot() -> Dictionary:
	return {"state": String(_state), "ticks_left": _ticks}

func restore(data: Dictionary) -> void:
	var s := StringName(String(data.get("state", "clear")))
	if s != &"clear" and s != &"rain" and s != &"thunder":
		s = &"clear"
	_state = s
	current = s
	_ticks = maxi(int(data.get("ticks_left", 0)), 0)
	_sync_rain()

func tick() -> void:
	_age += 1
	_ticks += 1
	if _rng == null:
		reset(Mc.world.seed if Mc.world != null else 0)
	_advance()
	_sync_rain()
	_strike_if_due()

static func sky_mult() -> float:
	if current == &"rain":
		return float(_Rule.value(&"rain_sky_darken"))
	if current == &"thunder":
		return float(_Rule.value(&"thunder_sky_darken"))
	return 1.0

func _set_state(s: StringName) -> void:
	_state = s
	current = s
	_ticks = 0

func force_state(s: StringName) -> bool:
	if s != &"clear" and s != &"rain" and s != &"thunder":
		return false
	var changed := s != _state
	_set_state(s)
	_sync_rain()
	if changed and Mc.events != null:
		Mc.events.emit(&"weather_changed", [_state, _state == &"thunder"])
	return true

func _advance() -> void:
	if not bool(_Rule.value(&"do_weather_cycle")):
		return
	if _state == &"clear" and _age < _first_min():
		return
	var r := _rng.randf()
	var next := _state
	if _state == &"clear":
		if r < float(_Rule.value(&"weather_rain_chance")):
			next = &"rain"
	elif _state == &"rain":
		var clear_p := float(_Rule.value(&"weather_clear_chance"))
		if r < clear_p:
			next = &"clear"
		elif r < clear_p + float(_Rule.value(&"weather_thunder_chance")):
			next = &"thunder"
	elif r < float(_Rule.value(&"weather_thunder_end_chance")):
		next = &"rain"
	if next != _state:
		_set_state(next)
		if Mc.events != null:
			Mc.events.emit(&"weather_changed", [_state, _state == &"thunder"])

func _first_min() -> int:
	var p := float(_Rule.value(&"weather_rain_chance"))
	if p <= 0:
		return 0
	return int(1.0 / p)

func _sync_rain() -> void:
	if _rain == null:
		return
	var active := _state != &"clear"
	var pos := Vector3.ZERO
	var vis := false
	if active:
		_tune_rain()
		var at: Variant = _camera_pos()
		if at != null:
			pos = at
			vis = _camera_exposed(pos)
	_rain.visible = vis
	_rain.emitting = vis
	if vis:
		_rain.position = pos + Vector3(0, 8, 0)

func _tune_rain() -> void:
	var want := int(_Rule.value(&"particle_max"))
	if want > 0 and _rain.amount != want:
		_rain.amount = want
	var r := float(_Rule.value(&"rain_radius"))
	var pm := _rain.process_material as ParticleProcessMaterial
	if pm != null and r > 0:
		pm.emission_box_extents = Vector3(r, 1, r)

func _camera_exposed(at: Vector3) -> bool:
	var cell := _Topology.floor_pos(at)
	var now := Mc.clock.tick_count if Mc.clock != null else 0
	if _has_cam_cell and cell == _cam_cell and now - _cam_cell_tick < 4:
		return _cam_exposed_cached
	var res := _scan_exposed(cell)
	_cam_cell = cell
	_cam_exposed_cached = res
	_cam_cell_tick = now
	_has_cam_cell = true
	return res

func _scan_exposed(pos: Vector3i) -> bool:
	if Mc.world == null or not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		return false
	var top := _Topology._MIN_Y + _Topology._WORLD_H
	var y := pos.y + 1
	while y < top:
		var st := Mc.world.get_block(Vector3i(pos.x, y, pos.z))
		if st != null and not st.is_air():
			return false
		y += 1
	return true

func _camera_pos() -> Variant:
	if Mc.world != null and Mc.world.is_inside_tree():
		var cam := Mc.world.get_viewport().get_camera_3d()
		if cam != null:
			return cam.global_position
	if Mc.game != null and Mc.game.player != null:
		return (Mc.game.player as Node3D).global_position
	return null

func _strike_if_due() -> void:
	if _state != &"thunder" or Mc.entities == null:
		return
	if _rng.randf() >= float(_Rule.value(&"lightning_chance")):
		return
	var cell: Variant = _strike_cell()
	if cell == null:
		return
	_strike_at(cell)

func _strike_cell() -> Variant:
	if Mc.game == null or Mc.game.player == null or Mc.world == null:
		return null
	var p := (Mc.game.player as Node3D).global_position
	var radius := float(_Rule.value(&"lightning_radius"))
	var x := p.x + _rng.randf_range(-radius, radius)
	var z := p.z + _rng.randf_range(-radius, radius)
	var at := Vector3i(floori(x), floori(p.y), floori(z))
	if not Mc.world.is_loaded(Mc.world.chunk_of(at)):
		return null
	return _top_air_cell(at)

func _top_air_cell(from: Vector3i) -> Variant:
	var y := _Topology._MIN_Y + _Topology._WORLD_H - 1
	while y > _Topology._MIN_Y:
		var st := Mc.world.get_block(Vector3i(from.x, y, from.z))
		if st != null and not st.is_air():
			return Vector3i(from.x, y + 1, from.z)
		y -= 1
	return null

func _strike_at(cell: Vector3i) -> void:
	var at := Vector3(cell) + Vector3(0.5, 0, 0.5)
	var e := Mc.entities.spawn(&"minecraft:lightning", at, {"stuck": true})
	var life := int(_Rule.value(&"lightning_ticks"))
	if e != null and life > 0:
		var eid: int = e.get_instance_id()
		Mc.clock.schedule(life, func() -> void:
			var me := instance_from_id(eid) as McEntity
			if me != null and is_instance_valid(me):
				me.despawn(false))
	_apply_splash(at, e)
	if Mc.audio != null:
		Mc.audio.play(&"weather.thunder", at)
	if Mc.events != null:
		Mc.events.emit(&"lightning_struck", [cell])

func _apply_splash(at: Vector3, bolt: Node3D) -> void:
	var dmg := float(_Rule.value(&"lightning_damage"))
	for t_v in Mc.entities.overlap(at, 3, McEntities.LAYER_PLAYER | McEntities.LAYER_ENTITY):
		var t := t_v as Node3D
		if t == null or not is_instance_valid(t) or t == bolt:
			continue
		var me := t as McEntity
		if me != null:
			me.data["burning"] = true
		if dmg <= 0:
			continue
		if t.has_method("damage") and t.get("health") != null \
				and float(t.get("health")) > 0:
			t.call("damage", dmg, {"kind": &"lightning"})
