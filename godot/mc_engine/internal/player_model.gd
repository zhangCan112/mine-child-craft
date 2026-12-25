extends RefCounted

const _PX := 1.0 / 16

static func build() -> Node3D:
	var root := Node3D.new()
	root.name = "Body"
	var skin := _mat(Color(1.0, 0.5, 0.5))
	var shirt := _mat(Color(0.5, 0.5, 1.0))
	var pants := _mat(Color(0.5, 0.5, 0.5))
	_part(root, "head", Vector3(0, (3 * 8) * _PX, 0), skin,
		Vector3(8, 8, 8) * _PX, Vector3(0, 4 * _PX, 0))
	_box(root, "body", Vector3(0, (8 + 4 + 6) * _PX, 0), shirt, Vector3(8, 8 + 4, 4) * _PX)
	_part(root, "leftArm", Vector3(6 * _PX, (3 * 8) * _PX, 0), skin,
		Vector3(4, 8 + 4, 4) * _PX, Vector3(0, -6 * _PX, 0))
	_part(root, "rightArm", Vector3(-6 * _PX, (3 * 8) * _PX, 0), skin,
		Vector3(4, 8 + 4, 4) * _PX, Vector3(0, -6 * _PX, 0))
	_part(root, "leftLeg", Vector3(2 * _PX, (8 + 4) * _PX, 0), pants,
		Vector3(4, 8 + 4, 4) * _PX, Vector3(0, -6 * _PX, 0))
	_part(root, "rightLeg", Vector3(-2 * _PX, (8 + 4) * _PX, 0), pants,
		Vector3(4, 8 + 4, 4) * _PX, Vector3(0, -6 * _PX, 0))
	return root

static func _part(parent: Node3D, node_name: String, pivot: Vector3,
		mat: StandardMaterial3D, size: Vector3, mesh_off: Vector3) -> void:
	var bone := Node3D.new()
	bone.name = node_name
	bone.position = pivot
	parent.add_child(bone)
	_box(bone, node_name + "_mesh", mesh_off, mat, size)

static func _box(parent: Node3D, node_name: String, pos: Vector3,
		mat: StandardMaterial3D, size: Vector3) -> void:
	var mi := MeshInstance3D.new()
	mi.name = node_name
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	parent.add_child(mi)

static func _mat(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	return m
