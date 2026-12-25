extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")

const _EMIT_Y := 8
const _FLAKE := 1.0 / 8
const _STREAK_W := 1.0 / 32.0
const _STREAK_H := 0.75

static var current: StringName = &"clear"

var _state: StringName = &"clear"
var _age: int = 0
var _ticks: int = 0
var _rng: RandomNumberGenerator = null
var _rain: GPUParticles3D = null
var _kind: StringName = &""
var _fall_ok: bool = false
var _has_cam_cell: bool = false
var _cam_cell: Vector3i = Vector3i.ZERO
var _cam_cover_cached: int = -1
var _cam_cell_tick: int = -1
var _cover: Dictionary = {}
var _has_points_cell: bool = false
var _points_cell: Vector3i = Vector3i.ZERO
var _points_any: bool = false
var _edit_sub: int = -1

func reset(world_seed: int) -> void:
	_state = &"clear"
	current = &"clear"
	_age = 0
	_ticks = 0
	_kind = &""
	_rng = RandomNumberGenerator.new()
	_rng.seed = hash([world_seed, &"weather"])
	_has_cam_cell = false
	_cam_cell_tick = -1
	_cover.clear()
	_has_points_cell = false
	if _rain != null:
		_rain.visible = false
		_rain.emitting = false

func attach_rain(node: GPUParticles3D) -> void:
	_rain = node
	if _edit_sub < 0 and Mc.events != null:
		_edit_sub = Mc.events.on(&"block_edited", _on_block_edited)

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
	if active and Mc.world != null and not _LayerDefs.has_sky(Mc.world.current_layer()):
		active = false
	var pos := Vector3.ZERO
	var vis := false
	if active:
		var at: Variant = _camera_pos()
		var kind := precip_kind_at(at if at != null else Vector3.ZERO)
		_tune_rain(kind)
		if kind != &"none" and at != null and _fall_ok:
			pos = at
			if _camera_cover(pos) < 0:
				vis = true
				_has_points_cell = false
				_set_pointed(false)
			else:
				vis = _expose_around(pos)
	_rain.visible = vis
	_rain.emitting = vis
	if vis:
		_rain.position = pos + Vector3(0, _EMIT_Y, 0)

func _tune_rain(kind: StringName) -> void:
	if _kind != kind:
		_kind = kind
		_apply_kind(kind)
		_rain.restart()
	var want := int(_Rule.value(&"particle_max"))
	if want > 0 and _rain.amount != want:
		_rain.amount = want
	var r := float(_Rule.value(&"rain_radius"))
	var pm := _rain.process_material as ParticleProcessMaterial
	if pm != null and r > 0:
		pm.emission_box_extents = Vector3(r, 1, r)

func _apply_kind(kind: StringName) -> void:
	var pm := _rain.process_material as ParticleProcessMaterial
	var mat: StandardMaterial3D = null
	if _rain.draw_pass_1 is QuadMesh:
		var quad := _rain.draw_pass_1 as QuadMesh
		if quad.material is StandardMaterial3D:
			mat = quad.material as StandardMaterial3D
	if pm == null:
		return
	var snow := kind == &"snow"
	var speed := float(_Rule.value(&"snow_fall_speed" if snow else &"rain_fall_speed"))
	var grav := float(_Rule.value(&"snow_gravity" if snow else &"rain_gravity"))
	var height := float(_Rule.value(&"precip_fall_height"))
	pm.direction = Vector3(0, -1, 0)
	pm.spread = 8 if snow else 0
	pm.gravity = Vector3(0, -grav, 0)
	pm.initial_velocity_min = speed
	pm.initial_velocity_max = speed
	var t := _fall_time(height, speed, grav)
	_fall_ok = t > 0
	if _fall_ok:
		_rain.lifetime = t
	if _rain.draw_pass_1 is QuadMesh:
		(_rain.draw_pass_1 as QuadMesh).size = Vector2(_FLAKE, _FLAKE) if snow else Vector2(_STREAK_W, _STREAK_H)
	if mat != null:
		mat.albedo_color = Color(1.0, 1.0, 1.0, 1.0) if snow else Color(0.5, 0.5, 1.0, 0.5)

static func _fall_time(height: float, speed: float, grav: float) -> float:
	var h: float = height if height > 0 else float(16)
	if grav > 0:
		return (-speed + sqrt(speed * speed + 2 * grav * h)) / grav
	return h / speed if speed > 0 else 0

static func precip_kind_at(at: Vector3) -> StringName:
	if Mc.world == null:
		return &"rain"
	var b: StringName = Mc.world.get_biome(_Topology.floor_pos(at))
	if b == &"":
		return &"rain"
	var table: Variant = _Rule.value(&"biome_precipitation")
	if not (table is Dictionary):
		return &"rain"
	var v: Variant = (table as Dictionary).get(b, (table as Dictionary).get(String(b), null))
	if v is String or v is StringName:
		return StringName(String(v))
	return &"rain"

static func precip_kind_now() -> StringName:
	if current == &"clear":
		return &"none"
	var at: Variant = _camera_pos()
	return precip_kind_at(at if at != null else Vector3.ZERO)

func precip_kind() -> StringName:
	return precip_kind_now()

func _camera_cover(at: Vector3) -> int:
	var cell := _Topology.floor_pos(at)
	var now := Mc.clock.tick_count if Mc.clock != null else 0
	if _has_cam_cell and cell == _cam_cell and now - _cam_cell_tick < 4:
		return _cam_cover_cached
	var res := cell.y + 1
	if Mc.world != null and Mc.world.is_loaded(Mc.world.chunk_of(cell)):
		res = _scan_up(cell.x, cell.z, cell.y + 1, _Topology._MIN_Y + _Topology._WORLD_H)
	_cam_cell = cell
	_cam_cover_cached = res
	_cam_cell_tick = now
	_has_cam_cell = true
	return res

func _scan_up(x: int, z: int, from: int, to: int) -> int:
	for y in range(from, to):
		if not Mc.world.get_block(Vector3i(x, y, z)).is_air():
			return y
	return -1

func _cover_in(cell: Vector3i, y1: int) -> Array:
	var key := Vector2i(cell.x, cell.z)
	var y0 := cell.y + 1
	var e: Variant = _cover.get(key)
	if e != null and e[2] >= 0 and e[2] < y0:
		e = null
	if e == null:
		e = [y0, y1, _scan_up(cell.x, cell.z, y0, y1 + 1), _drop_jitter(cell)]
		_cover[key] = e
		return e
	var lo: int = e[0]
	var hi: int = e[1]
	var cover: int = e[2]
	if y0 < lo:
		var below := _scan_up(cell.x, cell.z, y0, mini(y1, lo - 1) + 1)
		if below >= 0:
			cover = below
		lo = y0
	if cover < 0 and y1 > hi:
		cover = _scan_up(cell.x, cell.z, hi + 1, y1 + 1)
	if lo != e[0] or maxi(hi, y1) != hi or cover != e[2]:
		e[0] = lo
		e[1] = maxi(hi, y1)
		e[2] = cover
	return e

func _expose_around(at: Vector3) -> bool:
	if Mc.world == null:
		return false
	var cell := _Topology.floor_pos(at)
	if _has_points_cell and _points_cell == cell:
		return _points_any
	var r := maxi(int(_Rule.value(&"rain_radius")), 1)
	var top := maxi(cell.y + _EMIT_Y + 1, _camera_cover(at))
	var cols := PackedVector3Array()
	var x0 := cell.x - r + 1
	var z0 := cell.z - r + 1
	var x1 := cell.x + r + 1
	var z1 := cell.z + r + 1
	var s := _Topology._SECTION
	var first := _Topology.chunk_of(Vector3i(x0, cell.y, z0))
	var last := _Topology.chunk_of(Vector3i(x1 - 1, cell.y, z1 - 1))
	for cx in range(first.x, last.x + 1):
		for cz in range(first.y, last.y + 1):
			if not Mc.world.is_loaded(Vector2i(cx, cz)):
				continue
			for x in range(maxi(x0, cx * s), mini(x1, (cx + 1) * s)):
				for z in range(maxi(z0, cz * s), mini(z1, (cz + 1) * s)):
					var e := _cover_in(Vector3i(x, cell.y, z), top)
					if e[2] < 0 or e[2] > top:
						var local := Vector3(x + 0.5 - at.x, e[3].y, z + 0.5 - at.z) + \
								Vector3(e[3].x, 0, e[3].z)
						cols.append(local)
	_points_cell = cell
	_has_points_cell = true
	_points_any = not cols.is_empty()
	var pm := _rain.process_material as ParticleProcessMaterial
	if _points_any and pm != null:
		_apply_points(pm, cols, r)
	_set_pointed(_points_any)
	var span := r + r + 3
	if _cover.size() > span * span:
		for k: Vector2i in _cover.keys():
			if absi(k.x - cell.x) > r or absi(k.y - cell.z) > r:
				_cover.erase(k)
	return _points_any

func _apply_points(pm: ParticleProcessMaterial, cols: PackedVector3Array, r: int) -> void:
	var size := Vector3(r + r, 2, r + r)
	var img := Image.create(cols.size(), 1, false, Image.FORMAT_RGB8)
	for i in range(cols.size()):
		var local := cols[i]
		img.set_pixel(i, 0, Color(local.x / size.x + 0.5, local.y / size.y + 0.5,
			local.z / size.z + 0.5))
	pm.emission_shape_scale = size
	pm.emission_shape_offset = -size * 0.5
	pm.emission_point_texture = ImageTexture.create_from_image(img)
	pm.emission_point_count = cols.size()

func _set_pointed(on: bool) -> void:
	var pm := _rain.process_material as ParticleProcessMaterial
	if pm == null:
		return
	var want: int = ParticleProcessMaterial.EMISSION_SHAPE_POINTS if on \
			else ParticleProcessMaterial.EMISSION_SHAPE_BOX
	if pm.emission_shape == want:
		return
	pm.emission_shape = want
	if not on:
		pm.emission_shape_scale = Vector3.ONE
		pm.emission_shape_offset = Vector3.ZERO
	_rain.restart()

func _drop_jitter(cell: Vector3i) -> Vector3:
	return Vector3(
		(_unit(hash(Vector2i(cell.x, cell.z))) - 0.5) * 0.5,
		(_unit(hash(Vector2i(cell.z, -cell.x))) - 0.5) * 2,
		(_unit(hash(Vector2i(-cell.z, cell.x))) - 0.5) * 0.5)

func _unit(seed: int) -> float:
	return float(posmod(seed, 1000)) / 1000

func _on_block_edited(pos: Vector3i, _old: McBlockState, _new: McBlockState, _cause: StringName) -> void:
	_cover.erase(Vector2i(pos.x, pos.z))
	_has_points_cell = false
	if _has_cam_cell and pos.x == _cam_cell.x and pos.z == _cam_cell.z:
		_has_cam_cell = false

static func _camera_pos() -> Variant:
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
	_ignite(cell)
	if Mc.audio != null:
		Mc.audio.play(&"weather.thunder", at)
	if Mc.events != null:
		Mc.events.emit(&"lightning_struck", [cell])

func _ignite(cell: Vector3i) -> void:
	var fid := String(_Rule.value(&"lightning_fire_block"))
	if fid == "" or Mc.blocks == null or not Mc.blocks.has(StringName(fid)):
		return
	if not bool(_GameRules.get_rule(&"doFireTick", true)):
		return
	var chance := float(_Rule.value(&"lightning_fire_chance"))
	if chance <= 0 or _rng.randf() >= chance:
		return
	var cur := Mc.world.get_block(cell)
	if cur == null:
		return
	if not cur.is_air():
		var def := cur.def()
		if def == null or not def.is_replaceable:
			return
	Mc.world.edit(cell, Mc.blocks.state(StringName(fid)), &"lightning")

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
