extends MultiMeshInstance3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Shader := preload("res://mc_engine/internal/particle_material.gdshader")

var _cap: int = 0
var _head: int = 0
var _active: int = 0
var _splash_tick: int = -1
var _mm: MultiMesh = null
var _rng := RandomNumberGenerator.new()
var _avg: Dictionary = {}
var _avg_tex: Texture2D = null

var _pos := PackedVector3Array()
var _vel := PackedVector3Array()
var _life := PackedFloat32Array()
var _grav := PackedFloat32Array()
var _drag := PackedFloat32Array()
var _size := PackedFloat32Array()
var _alpha := PackedFloat32Array()
var _col := PackedColorArray()

func _init() -> void:
	top_level = true
	visible = false
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_rng.seed = hash("mc_particles")

func _ready() -> void:
	Mc.events.on(&"block_broken", _on_block_broken)
	Mc.events.on(&"explosion", _on_explosion)
	Mc.events.on(&"entity_hurt", _on_entity_hurt)
	Mc.events.on(&"entity_died", _on_entity_died)
	Mc.events.on(&"item_picked_up", _on_item_picked_up)
	Mc.events.on(&"block_edited", _on_block_edited)
	Mc.clock.tick.connect(_on_tick)

func _exit_tree() -> void:
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_tick):
		Mc.clock.tick.disconnect(_on_tick)
	Mc.events.off_all(self)

func clear() -> void:
	_teardown()
	_ensure()

func emit_burst(kind: StringName, pos: Vector3, count: int, color: Color, speed: float,
		life_ticks: int, gravity: float) -> void:
	_ensure()
	if _mm == null or count <= 0 or life_ticks <= 0:
		return
	var size := _size_of(kind)
	var drag := _drag_of(kind)
	for i in range(count):
		var slot := _take_slot()
		_pos[slot] = pos + Vector3(_rng.randf() - 0.5, _rng.randf() - 0.5,
			_rng.randf() - 0.5) * 0.5
		_vel[slot] = Vector3(_rng.randf() - 0.5, _rng.randf() - 0.5,
			_rng.randf() - 0.5) * speed
		_life[slot] = float(life_ticks)
		_grav[slot] = gravity
		_drag[slot] = drag
		_size[slot] = size
		_col[slot] = Color(color.r, color.g, color.b, 1.0)
		_alpha[slot] = color.a

func _take_slot() -> int:
	if _active < _cap:
		_head = 0
		_active += 1
		return _active - 1
	var slot := _head
	_head = (_head + 1) % _cap
	return slot

func active_count() -> int:
	return _active

func _physics_process(_delta: float) -> void:
	_advance(1)

func _advance(frames: int) -> void:
	if _mm == null:
		return
	for f in range(frames):
		if _active <= 0:
			break
		_step()
	_sync_visual()

func _step() -> void:
	var step := 1.0 / 3
	var n := _active
	for i in range(n - 1, -1, -1):
		var v := _vel[i]
		v.y -= _grav[i] * step
		v *= pow(_drag[i], step)
		_vel[i] = v
		_pos[i] += v * step
		var life: float = _life[i] - step
		_life[i] = life
		if life > 0:
			continue
		n -= 1
		if i < n:
			_move_slot(n, i)
		_life[n] = 0
	_active = n

func _move_slot(from: int, to: int) -> void:
	_pos[to] = _pos[from]
	_vel[to] = _vel[from]
	_life[to] = _life[from]
	_grav[to] = _grav[from]
	_drag[to] = _drag[from]
	_size[to] = _size[from]
	_col[to] = _col[from]
	_alpha[to] = _alpha[from]

func _sync_visual() -> void:
	if _active <= 0:
		visible = false
		return
	visible = true
	_mm.visible_instance_count = _active
	for i in range(_active):
		var s: float = _size[i]
		_mm.set_instance_transform(i,
			Transform3D(Basis().scaled(Vector3(s, s, s)), _pos[i]))
		_mm.set_instance_color(i, _col[i])
		_mm.set_instance_custom_data(i, Color(_alpha[i], 0, 0, 0))

func _on_block_broken(pos: Vector3i, state: McBlockState, _player) -> void:
	if state == null:
		return
	_burst_atlas(&"block_break", _Topo.cell_center(pos), _avg_color(state))

func _on_explosion(center: Vector3, _power: float) -> void:
	_burst(&"explosion", center)
	_burst(&"smoke", center)

func _on_entity_hurt(entity: McEntity, _amount: float, source: Dictionary) -> void:
	if entity == null or not bool(source.get("crit", false)):
		return
	_burst(&"crit", entity.global_position + Vector3(0, 0.5, 0))

func _on_entity_died(entity: McEntity, _cause: StringName) -> void:
	if entity == null:
		return
	_burst(&"poof", entity.global_position + Vector3(0, 0.5, 0))

func _on_item_picked_up(player, _stack: McStack) -> void:
	if player == null or not (player is Node3D):
		return
	_burst(&"xp", (player as Node3D).global_position + Vector3(0, 0.5, 0))

func _on_block_edited(pos: Vector3i, _old: McBlockState, _new: McBlockState,
		cause: StringName) -> void:
	if cause != &"fluid":
		return
	var now := Mc.clock.tick_count
	if _splash_tick == now:
		return
	_splash_tick = now
	_burst(&"splash", _Topo.cell_center(pos))

func _on_tick(n: int) -> void:
	var interval := int(_Rule.value(&"flame_interval_ticks"))
	if interval <= 0 or n % interval != 0:
		return
	for ent in Mc.entities.all():
		if ent == null or not is_instance_valid(ent):
			continue
		if not bool(ent.data.get("burning", false)):
			continue
		_burst(&"flame", ent.global_position + Vector3(0, 0.5, 0))

func _burst(kind: StringName, pos: Vector3) -> void:
	var d := _def_of(kind)
	if d.is_empty():
		return
	emit_burst(kind, pos, int(d.get("count", 0)), _rule_color(d.get("color", null)),
		float(d.get("speed", 0)), int(d.get("life", 0)), float(d.get("gravity", 0)))

func _burst_atlas(kind: StringName, pos: Vector3, color: Color) -> void:
	var d := _def_of(kind)
	if d.is_empty():
		return
	emit_burst(kind, pos, int(d.get("count", 0)), color, float(d.get("speed", 0)),
		int(d.get("life", 0)), float(d.get("gravity", 0)))

func _def_of(kind: StringName) -> Dictionary:
	var v: Variant = _Rule.value(&"particles")
	if not (v is Dictionary):
		return {}
	var e: Variant = (v as Dictionary).get(String(kind), null)
	if e is Dictionary:
		return e
	return {}

func _size_of(kind: StringName) -> float:
	var d := _def_of(kind)
	if d.is_empty():
		return 0.5
	return float(d.get("size", 0.5))

func _drag_of(kind: StringName) -> float:
	var d := _def_of(kind)
	if d.is_empty():
		return 1.0
	return float(d.get("drag", 1.0))

func _rule_color(v: Variant) -> Color:
	if v is Color:
		return v
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v
		var alpha := int(a[3]) if a.size() >= 4 else 255
		return Color8(int(a[0]), int(a[1]), int(a[2]), alpha)
	return Color(0.5, 0.5, 0.5, 1.0)

func _avg_color(state: McBlockState) -> Color:
	var id := state.def_id
	var tex := _atlas_tex()
	if tex != _avg_tex:
		_avg.clear()
		_avg_tex = tex
	if _avg.has(id):
		return _avg[id]
	var col := _sample_atlas(id)
	_avg[id] = col
	return col

func _atlas_tex() -> Texture2D:
	if Mc.world.block_material == null:
		return null
	var tex: Variant = Mc.world.block_material.get_shader_parameter(&"atlas")
	return tex as Texture2D if tex is Texture2D else null

func _sample_atlas(id: StringName) -> Color:
	var mat: ShaderMaterial = Mc.world.block_material
	var tex: Texture2D = _atlas_tex()
	if mat == null or tex == null or not mat.has_meta(&"atlas_map"):
		return Color(0.5, 0.5, 0.5, 1.0)
	var map_v: Variant = mat.get_meta(&"atlas_map")
	if not (map_v is Dictionary):
		return Color(0.5, 0.5, 0.5, 1.0)
	var entry_v: Variant = (map_v as Dictionary).get(id,
		(map_v as Dictionary).get(String(id), null))
	if not (entry_v is Dictionary):
		return Color(0.5, 0.5, 0.5, 1.0)
	var rect_v: Variant = (entry_v as Dictionary).get(&"side", null)
	if not (rect_v is Array) or (rect_v as Array).size() < 4:
		return Color(0.5, 0.5, 0.5, 1.0)
	var img := tex.get_image()
	if img == null or img.is_empty():
		return Color(0.5, 0.5, 0.5, 1.0)
	if img.is_compressed():
		img = img.duplicate() as Image
		img.decompress()
	var r: float = 0
	var g: float = 0
	var b: float = 0
	var n: float = 0
	var w := img.get_width()
	var h := img.get_height()
	var x0 := int(round(float(rect_v[0]) * float(w)))
	var y0 := int(round(float(rect_v[1]) * float(h)))
	var x1 := int(round(float(rect_v[2]) * float(w)))
	var y1 := int(round(float(rect_v[3]) * float(h)))
	for y in range(y0, maxi(y1, y0 + 1)):
		for x in range(x0, maxi(x1, x0 + 1)):
			var px := img.get_pixel(mini(x, w - 1), mini(y, h - 1))
			if px.a <= 0:
				continue
			r += px.r
			g += px.g
			b += px.b
			n += 1.0
	if n <= 0:
		return Color(0.5, 0.5, 0.5, 1.0)
	return Color(r / n, g / n, b / n, 1.0)

func _ensure() -> void:
	var cap := int(_Rule.value(&"particle_max"))
	if cap <= 0:
		_teardown()
		return
	if _mm != null and _cap == cap:
		return
	_teardown()
	_build(cap)

func _build(cap: int) -> void:
	_cap = cap
	_pos.resize(cap)
	_vel.resize(cap)
	_life.resize(cap)
	_grav.resize(cap)
	_drag.resize(cap)
	_size.resize(cap)
	_alpha.resize(cap)
	_col.resize(cap)
	for i in range(cap):
		_life[i] = 0
		_size[i] = 0.5
		_drag[i] = 1.0
		_alpha[i] = 1.0
		_col[i] = Color(1.0, 1.0, 1.0, 1.0)
	var mesh := QuadMesh.new()
	mesh.size = Vector2.ONE
	var mat := ShaderMaterial.new()
	mat.shader = _Shader
	mesh.material = mat
	_mm = MultiMesh.new()
	_mm.transform_format = MultiMesh.TRANSFORM_3D
	_mm.use_colors = true
	_mm.use_custom_data = true
	_mm.mesh = mesh
	_mm.instance_count = cap
	multimesh = _mm

func _teardown() -> void:
	_cap = 0
	_head = 0
	_active = 0
	_mm = null
	multimesh = null
	visible = false
