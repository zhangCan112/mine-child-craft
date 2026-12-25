extends MeshInstance3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")

var _mat: StandardMaterial3D = null
var _mesh: ArrayMesh = null
var _key: String = ""
var _half: float = 0.5 + 0.5 / 255
var _margin: float = 0.5 / 255
var _half_vec: Vector3 = Vector3.ONE * 0.5
var _sub: int = 0
var _screens: int = 0

func _init() -> void:
	_mat = StandardMaterial3D.new()
	_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mat.albedo_color = Color8(8, 8, 8)
	visible = false
	top_level = true
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _ready() -> void:
	Mc.clock.tick.connect(_on_tick)
	if Mc.events != null:
		_sub = Mc.events.on(&"mc:hud_screens", _on_screens)

func _exit_tree() -> void:
	if _sub != 0 and Mc.events != null:
		Mc.events.off(_sub)
		_sub = 0

func _notification(what: int) -> void:
	if what == NOTIFICATION_PAUSED:
		visible = false

func clear() -> void:
	visible = false

func _on_screens(depth: int) -> void:
	_screens = depth

func _menu_open() -> bool:
	return _screens > 0

func _on_tick(_n: int) -> void:
	var w := float(_Rule.value(&"outline_width"))
	if w <= 0:
		visible = false
		return
	var p = Mc.game.player if Mc.game != null else null
	if p == null or not is_instance_valid(p) or float(p.health) <= 0 or _menu_open():
		visible = false
		return
	_apply(p.look_target())

func _apply(hit: McRayHit) -> void:
	var boxes := _target_boxes(hit)
	if boxes.is_empty():
		visible = false
		return
	position = _Topo.cell_center(hit.block_pos)
	_ensure_mesh(boxes)
	visible = true

func _full() -> Dictionary:
	return {
		"lo": Vector3(-_half, -_half, -_half),
		"hi": Vector3(_half, _half, _half),
	}

func _target_boxes(hit: McRayHit) -> Array:
	if hit == null or hit.hit_kind != &"block" or hit.is_fluid:
		return []
	var st := hit.block
	if st == null or st.is_air():
		return []
	var d := st.def()
	if d == null or d.is_fluid:
		return []
	if d.render_kind == &"cross":
		var inset := 1.0 / 8
		return [{"lo": Vector3(inset, 0, inset) - _half_vec, "hi": Vector3(1.0 - inset, 1.0 - 1.0 / 4, 1.0 - inset) - _half_vec}]
	if d.hitbox == "none":
		return []
	var shapes: Array[AABB] = _BlockShapes.boxes_for(st)
	if shapes.is_empty():
		if d.render_kind == &"box":
			var side := 0.5 - 1.0 / 16
			var top := float(15) / 16 - 0.5
			return [{
				"lo": Vector3(-side - _margin, -0.5 - _margin, -side - _margin),
				"hi": Vector3(side + _margin, top + _margin, side + _margin),
			}]
		return [_full()]
	var out: Array = []
	var m := Vector3.ONE * _margin
	for a: AABB in shapes:
		out.append({"lo": a.position - _half_vec - m, "hi": a.end - _half_vec + m})
	return out

func _append_box(pts: PackedVector3Array, lo: Vector3, hi: Vector3) -> void:
	var ring := [
		Vector2(lo.x, lo.z), Vector2(hi.x, lo.z),
		Vector2(hi.x, hi.z), Vector2(lo.x, hi.z),
	]
	for i in range(4):
		var j := (i + 1) % 4
		var bl := Vector3(ring[i].x, lo.y, ring[i].y)
		var br := Vector3(ring[j].x, lo.y, ring[j].y)
		var tl := Vector3(ring[i].x, hi.y, ring[i].y)
		var tr := Vector3(ring[j].x, hi.y, ring[j].y)
		pts.append(bl)
		pts.append(br)
		pts.append(tl)
		pts.append(tr)
		pts.append(bl)
		pts.append(tl)

func _ensure_mesh(boxes: Array) -> void:
	var parts := PackedStringArray()
	for b: Dictionary in boxes:
		parts.append("%s|%s" % [b["lo"], b["hi"]])
	var key := "|".join(parts)
	if _mesh != null and key == _key:
		return
	var pts := PackedVector3Array()
	for b: Dictionary in boxes:
		_append_box(pts, b["lo"], b["hi"])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = pts
	_mesh = ArrayMesh.new()
	_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_LINES, arrays)
	_mesh.surface_set_material(0, _mat)
	mesh = _mesh
	_key = key
