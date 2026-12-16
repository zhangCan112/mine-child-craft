extends Node3D

const CELL := 2

var _grid: int = 16

func _ready() -> void:
	_run.call_deferred()

func _quad(parent: Node3D, mat: Material, pos: Vector3, xform: Transform3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var arrays := QuadMesh.new().get_mesh_arrays()
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	var cs := 1.0 / float(_grid)
	for i in range(uvs.size()):
		uvs[i] = Vector2(CELL * cs + uvs[i].x * cs, uvs[i].y * cs)
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	var cols := PackedColorArray()
	cols.resize((arrays[Mesh.ARRAY_VERTEX] as PackedVector3Array).size())
	cols.fill(Color(0.0, 1.0, 1.0, 0.0))
	arrays[Mesh.ARRAY_COLOR] = cols
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mi.mesh = am
	mi.material_override = mat
	mi.transform = xform
	mi.position = pos
	parent.add_child(mi)
	return mi

func _run() -> void:
	if not Mc.packs.load("res://packs/vanilla"):
		print("ATLAS_PROBE_FAIL pack")
		get_tree().quit(1)
		return
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		print("ATLAS_PROBE_FAIL world")
		get_tree().quit(1)
		return
	var p = Mc.game.player
	var cam: Camera3D = p._camera
	var xf: Transform3D = cam.global_transform
	var fwd: Vector3 = -xf.basis.z
	var mat: ShaderMaterial = Mc.world.block_material
	_grid = int(mat.get_meta(&"atlas_grid", 16))
	var std := StandardMaterial3D.new()
	std.albedo_texture = mat.get_shader_parameter(&"atlas")
	std.uv1_scale = Vector3(1.0 / float(_grid), 1.0 / float(_grid), 1.0)
	std.uv1_offset = Vector3(CELL / float(_grid), 0.0, 0.0)
	std.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	std.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var root3d: Node3D = Mc.world._chunk_root
	var a := _quad(root3d, mat, Vector3.ZERO, xf)
	a.position = xf.origin + fwd * 2.0 - xf.basis.x * 1.5
	var b := _quad(root3d, mat, Vector3.ZERO, xf)
	b.position = xf.origin + fwd * 2.0
	var am2 := ArrayMesh.new()
	var arr2: Array = (b.mesh as ArrayMesh).surface_get_arrays(0)
	var c2 := PackedColorArray()
	c2.resize((arr2[Mesh.ARRAY_VERTEX] as PackedVector3Array).size())
	c2.fill(Color(0.0, 1.0, 1.0, 1.0))
	arr2[Mesh.ARRAY_COLOR] = c2
	am2.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr2)
	b.mesh = am2
	var c := _quad(root3d, std, Vector3.ZERO, xf)
	c.position = xf.origin + fwd * 2.0 + xf.basis.x * 1.5
	for i in range(6):
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	img.save_png("res://test-results/atlas_probe.png")
	var out := PackedStringArray()
	var names := PackedStringArray()
	for cl in get_tree().root.get_children():
		if cl is CanvasLayer:
			var cn := PackedStringArray()
			for n in cl.get_children():
				cn.append(n.name)
			names.append("layer=%s [%s]" % [cl.name, ", ".join(cn)])
	out.append("CANVAS " + " ; ".join(names))
	var hud = Mc.hud
	if hud != null and hud._root != null:
		var cont: Control = hud._root._container
		var vp: SubViewport = hud._root.viewport
		var kids := vp.get_children()
		var all_vis := PackedInt32Array()
		for k in kids:
			all_vis.append(1 if (k as CanvasItem).visible else 0)
			(k as CanvasItem).visible = false
		await get_tree().process_frame
		await get_tree().process_frame
		var img1: Image = get_viewport().get_texture().get_image()
		var sk1 := img1.get_pixel(640, 30)
		out.append("HUDALLHIDE sky -> rgb(%d,%d,%d) kids=%d" % [int(sk1.r8), int(sk1.g8), int(sk1.b8), kids.size()])
		for i in range(kids.size()):
			if all_vis[i] == 0:
				continue
			(kids[i] as CanvasItem).visible = true
			await get_tree().process_frame
			await get_tree().process_frame
			var ski: Image = get_viewport().get_texture().get_image()
			var sk := ski.get_pixel(640, 30)
			out.append("SHOW %s -> rgb(%d,%d,%d)" % [kids[i].name, int(sk.r8), int(sk.g8), int(sk.b8)])
			(kids[i] as CanvasItem).visible = false
		cont.visible = false
		for i in range(3):
			await get_tree().process_frame
		var img2: Image = get_viewport().get_texture().get_image()
		var sk2 := img2.get_pixel(640, 30)
		out.append("HUDHIDE sky -> rgb(%d,%d,%d)" % [int(sk2.r8), int(sk2.g8), int(sk2.b8)])
		cont.visible = true
	for pair in [["a", a], ["b", b], ["c", c]]:
		var pp: Vector2 = cam.unproject_position((pair[1] as Node3D).global_position)
		var col := img.get_pixel(int(pp.x), int(pp.y))
		var lin := col.srgb_to_linear()
		out.append("%s rgb(%d,%d,%d) lin(%.4f,%.4f,%.4f)@%s" % [pair[0], int(col.r8), int(col.g8), int(col.b8), lin.r, lin.g, lin.b, pp])
	var sk := img.get_pixel(640, 30)
	out.append("sky rgb(%d,%d,%d) cam_attrs=%s env=%s" % [int(sk.r8), int(sk.g8), int(sk.b8),
		str(cam.attributes != null), str(cam.get_world_3d().environment != null)])
	print("ATLAS_PROBE " + " | ".join(out))
	get_tree().quit(0)
