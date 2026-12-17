extends Node

const _TEX := "res://packs/vanilla/textures/entity/player/wide/steve.png"

const _ARM_REGION := Vector2(40, 16)
const _LEFT_ARM_REGION := Vector2(32, 48)

const _AW := 4
const _AH := 12
const _AD := 4

const _SKIN_W := 64.0
const _SKIN_H := 64.0

const _THICK := 0.18
const _LENGTH := 0.46

const _GRIP := Vector3(0.1, 0.12, -0.44)
const _DIR := Vector3(0.2, 0.22, -0.62)
const _LEFT_GRIP := Vector3(-0.1, 0.12, -0.44)
const _LEFT_DIR := Vector3(-0.2, 0.22, -0.62)

func _ready() -> void:
	_setup_arm("../Viewport/Hand/Arm", _ARM_REGION, _GRIP, _DIR)
	_setup_arm("../Viewport/LeftHand/Arm", _LEFT_ARM_REGION, _LEFT_GRIP, _LEFT_DIR)

func _setup_arm(path: String, region: Vector2, grip: Vector3, dir_v: Vector3) -> void:
	var arm := get_node_or_null(path) as MeshInstance3D
	if arm == null:
		return
	arm.mesh = _build_mesh(region)
	var dir: Vector3 = dir_v.normalized()
	arm.position = grip - dir * _LENGTH
	arm.basis = Basis.looking_at(-dir, Vector3.UP)
	arm.visible = true

func _build_mesh(region: Vector2) -> ArrayMesh:
	var tex := load(_TEX) as Texture2D
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = tex
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.cull_mode = BaseMaterial3D.CULL_BACK
	var u := int(region.x)
	var v := int(region.y)
	var rects := [
		[u + _AD, v + _AD, _AW, _AH],
		[u, v + _AD, _AD, _AH],
		[u + _AD + _AW + _AD, v + _AD, _AW, _AH],
		[u + _AD + _AW, v + _AD, _AD, _AH],
		[u + _AD, v, _AW, _AD],
		[u + _AD + _AW, v, _AW, _AD],
	]
	var faces := [
		{"n": Vector3(1, 0, 0), "u": Vector3(0, 1, 0), "v": Vector3(0, 0, 1)},
		{"n": Vector3(-1, 0, 0), "u": Vector3(0, 1, 0), "v": Vector3(0, 0, -1)},
		{"n": Vector3(0, 1, 0), "u": Vector3(1, 0, 0), "v": Vector3(0, 0, 1)},
		{"n": Vector3(0, -1, 0), "u": Vector3(1, 0, 0), "v": Vector3(0, 0, -1)},
		{"n": Vector3(0, 0, -1), "u": Vector3(1, 0, 0), "v": Vector3(0, 1, 0)},
		{"n": Vector3(0, 0, 1), "u": Vector3(-1, 0, 0), "v": Vector3(0, 1, 0)},
	]
	var half := Vector3(_THICK / 2.0, _THICK / 2.0, _LENGTH / 2.0)
	var z0 := _LENGTH / 2.0
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var vc := 0
	for fi in range(6):
		var face: Dictionary = faces[fi]
		var n: Vector3 = face["n"]
		var center := Vector3(n.x * half.x, n.y * half.y, n.z * half.z + z0)
		var ua: Vector3 = face["u"]
		var va: Vector3 = face["v"]
		var du: float = ua.x * half.x + ua.y * half.y + ua.z * half.z
		var dv: float = va.x * half.x + va.y * half.y + va.z * half.z
		var p00: Vector3 = center - ua * du - va * dv
		var rect: Array = rects[fi]
		var ru := float(rect[0]) / _SKIN_W
		var rv := float(rect[1]) / _SKIN_H
		var rw := float(rect[2]) / _SKIN_W
		var rh := float(rect[3]) / _SKIN_H
		var uvs := [
			Vector2(ru, rv), Vector2(ru + rw, rv),
			Vector2(ru + rw, rv + rh), Vector2(ru, rv + rh),
		]
		var corners: Array
		var tu: Vector3 = ua * du * 2.0
		var tv: Vector3 = va * dv * 2.0
		if ua.cross(va).dot(n) < 0.0:
			corners = [p00, p00 + tu, p00 + tu + tv, p00 + tv]
		else:
			corners = [p00, p00 + tv, p00 + tv + tu, p00 + tu]
			uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]
		for i in range(4):
			st.set_normal(n)
			st.set_uv(uvs[i])
			st.add_vertex(corners[i])
		st.set_material(mat)
		st.add_index(vc)
		st.add_index(vc + 1)
		st.add_index(vc + 2)
		st.add_index(vc)
		st.add_index(vc + 2)
		st.add_index(vc + 3)
		vc += 4
	return st.commit()
