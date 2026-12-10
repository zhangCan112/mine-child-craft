extends Node3D

const _LOG_COLOR := Color(0.45, 0.3, 0.15)
const _LEAF_COLOR := Color(0.25, 0.6, 0.2)
const _LEAF_TAG: StringName = &"minecraft:leaves"

var _duration: float = 0.8
var fall_dir: Vector3 = Vector3(1, 0, 0)
var fall_axis: Vector3 = Vector3(0, 0, -1)

func setup(origin: Vector3i, members: Array) -> void:
	_duration = maxf(_rule_seconds(), 0.1)
	var pivot_y := origin.y
	for v: Variant in members:
		var p: Vector3i = v
		if p.x == origin.x and p.z == origin.z and p.y < pivot_y:
			pivot_y = p.y
	position = Vector3(float(origin.x) + 0.5, float(pivot_y), float(origin.z) + 0.5)
	fall_dir = _fall_dir(Vector3(float(origin.x) + 0.5, float(origin.y), float(origin.z) + 0.5))
	fall_axis = Vector3.UP.cross(fall_dir)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	var mesh := BoxMesh.new()
	mesh.size = Vector3(1, 1, 1)
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mesh.material = mat
	mm.mesh = mesh
	mm.instance_count = members.size()
	for i in range(members.size()):
		var p: Vector3i = members[i]
		mm.set_instance_transform(i, Transform3D(Basis(), Vector3(p) + Vector3(0.5, 0.5, 0.5) - position))
		mm.set_instance_color(i, _color_of(p))
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	add_child(mi)
	set_meta(&"fall_mat", mat)

func box_count() -> int:
	var mi := get_child(0) as MultiMeshInstance3D
	if mi == null or mi.multimesh == null:
		return 0
	return mi.multimesh.instance_count

func _ready() -> void:
	var tw := create_tween()
	tw.tween_method(_set_tilt, 0.0, PI / 2, _duration) \
		.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	var mat: StandardMaterial3D = get_meta(&"fall_mat")
	tw.chain().tween_property(mat, "albedo_color:a", 0.0, maxf(_duration * 0.3, 0.05))
	tw.finished.connect(queue_free)

func _set_tilt(a: float) -> void:
	basis = Basis(fall_axis, a)

func _fall_dir(origin3: Vector3) -> Vector3:
	var p_v: Variant = Mc.game.player if Mc.game != null else null
	if p_v is Node3D and is_instance_valid(p_v):
		var pp: Vector3 = (p_v as Node3D).global_position
		var d := Vector3(origin3.x - pp.x, 0.0, origin3.z - pp.z)
		if d.length() > 0.01:
			return d.normalized()
	return Vector3(1, 0, 0)

func _color_of(p: Vector3i) -> Color:
	if Mc.world != null:
		var st := Mc.world.get_block(p)
		if st != null and not st.is_air() and st.def() != null \
				and (st.def() as McBlockDef).tags.has(_LEAF_TAG):
			return _LEAF_COLOR
	return _LOG_COLOR

func _rule_seconds() -> float:
	if Mc.hooks != null:
		var cb := Mc.hooks.get_hook(&"rule")
		if cb.is_valid():
			return float(cb.call(&"tree_fall_seconds", 0.8))
	return 0.8
