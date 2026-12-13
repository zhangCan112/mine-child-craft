extends RefCounted

static var _QuadLegRe: RegEx = RegEx.create_from_string("^(?i)(left|right)(front|hind|fore)(leg)?$|^leg[0-9]$")

const _ArmRatio := 0.8

const _Faces := [
	{"n": Vector3(0, 0, -1), "u": Vector3(-1, 0, 0), "v": Vector3(0, -1, 0)},
	{"n": Vector3(1, 0, 0), "u": Vector3(0, 0, 1), "v": Vector3(0, -1, 0)},
	{"n": Vector3(0, 0, 1), "u": Vector3(1, 0, 0), "v": Vector3(0, -1, 0)},
	{"n": Vector3(-1, 0, 0), "u": Vector3(0, 0, -1), "v": Vector3(0, -1, 0)},
	{"n": Vector3(0, 1, 0), "u": Vector3(1, 0, 0), "v": Vector3(0, 0, -1)},
	{"n": Vector3(0, -1, 0), "u": Vector3(1, 0, 0), "v": Vector3(0, 0, 1)},
]

static func load_json(path: String) -> Dictionary:
	var txt := FileAccess.get_file_as_string(path)
	if txt.is_empty():
		return {}
	var v: Variant = JSON.parse_string(txt)
	return v if v is Dictionary else {}

static func _px(pos: Vector3) -> Vector3:
	return Vector3(-pos.x / 16, pos.y / 16, pos.z / 16)

static func build(id: StringName, geo: Dictionary, anim: Dictionary, texture: Texture2D) -> Node3D:
	var root := Node3D.new()
	root.name = "visual"
	root.set_meta(&"model_id", id)
	var tex_v: Variant = geo.get("texture", [16, 16])
	var tex_size := Vector2i(int((tex_v as Array)[0]), int((tex_v as Array)[1]))
	var mat := StandardMaterial3D.new()
	if texture != null:
		mat.albedo_texture = texture
		tex_size = texture.get_size()
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	mat.vertex_color_use_as_albedo = true
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var pivots := {}
	var nodes := {}
	var paths := {}
	var bases := {}
	var has_left_leg := false
	var has_right_arm := false
	var has_quad_leg := false
	for b_v in geo.get("bones", []):
		var b: Dictionary = b_v
		var bname := String(b.get("name", ""))
		var bone := Node3D.new()
		bone.name = bname
		var pv: Array = b.get("pivot", [0, 0, 0])
		var pivot := Vector3(float(pv[0]), float(pv[1]), float(pv[2]))
		pivots[bname] = pivot
		var parent: Node3D = root
		var parent_pivot := Vector3.ZERO
		var pname := String(b.get("parent", ""))
		if pname != "" and nodes.has(pname):
			parent = nodes[pname]
			parent_pivot = pivots[pname]
		bone.position = _px(pivot) - _px(parent_pivot)
		var rv: Array = b.get("rotation", [0, 0, 0])
		bone.rotation_degrees = Vector3(float(rv[0]), float(rv[1]), float(rv[2]))
		parent.add_child(bone)
		nodes[bname] = bone
		var bone_path := bname
		if pname != "" and paths.has(pname.to_lower()):
			bone_path = String(paths[pname.to_lower()]) + "/" + bname
		paths[bname.to_lower()] = bone_path
		bases[bname.to_lower()] = bone.position
		if bname == "leftLeg":
			has_left_leg = true
		elif bname == "rightArm":
			has_right_arm = true
		has_quad_leg = has_quad_leg or _QuadLegRe.search(bname) != null
		var cubes: Array = b.get("cubes", [])
		if cubes.is_empty():
			continue
		var mi := MeshInstance3D.new()
		mi.name = bname + "_mesh"
		mi.mesh = _build_cubes(cubes, pivot, tex_size)
		mi.material_override = mat
		bone.add_child(mi)
	root.set_meta(&"humanoid", (has_left_leg and has_right_arm) or has_quad_leg)
	root.add_child(_build_player(anim, paths, bases))
	return root

static func _build_cubes(cubes: Array, pivot: Vector3, tex_size: Vector2i) -> ArrayMesh:
	var st := SurfaceTool.new()
	var mesh := ArrayMesh.new()
	if cubes.is_empty():
		return mesh
	var rel := _px(pivot)
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var vc := 0
	for c_v in cubes:
		var c: Dictionary = c_v
		var o: Array = c.get("origin", [0, 0, 0])
		var s: Array = c.get("size", [0, 0, 0])
		var inf := float(c.get("inflate", 0)) / 16
		var x0 := -(float(o[0]) + float(s[0])) / 16 - inf
		var x1 := -float(o[0]) / 16 + inf
		var y0 := float(o[1]) / 16 - inf
		var y1 := (float(o[1]) + float(s[1])) / 16 + inf
		var z0 := float(o[2]) / 16 - inf
		var z1 := (float(o[2]) + float(s[2])) / 16 + inf
		var rects := _face_rects(c, int(s[0]), int(s[1]), int(s[2]))
		var mirror := bool(c.get("mirror_uv", false))
		for fi in range(6):
			var face: Dictionary = _Faces[fi]
			var n: Vector3 = face["n"]
			var ua: Vector3 = face["u"]
			var va: Vector3 = face["v"]
			var rect: Array = rects[fi]
			var center := Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2) \
				+ Vector3(n.x * (x1 - x0) / 2, n.y * (y1 - y0) / 2, n.z * (z1 - z0) / 2)
			var du := _span(ua, x0, x1, y0, y1, z0, z1)
			var dv := _span(va, x0, x1, y0, y1, z0, z1)
			var p00 := center - ua * (du / 2) - va * (dv / 2)
			var tu := ua * du
			var tv := va * dv
			var ru := float(rect[0])
			var rvv := float(rect[1])
			var rw := float(rect[2])
			var rh := float(rect[3])
			var uvs := [
				Vector2(ru, rvv), Vector2(ru + rw, rvv),
				Vector2(ru + rw, rvv + rh), Vector2(ru, rvv + rh),
			]
			var corners: Array
			if ua.cross(va).dot(n) > 0:
				corners = [p00, p00 + tu, p00 + tu + tv, p00 + tv]
			else:
				corners = [p00, p00 + tv, p00 + tu + tv, p00 + tu]
				uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]
			for i in range(4):
				var uv: Vector2 = uvs[i]
				if mirror:
					uv = Vector2(2 * ru + rw - uv.x, uv.y)
				st.set_normal(n)
				st.set_uv(Vector2(uv.x / tex_size.x, uv.y / tex_size.y))
				st.add_vertex((corners[i] as Vector3) - rel)
				vc += 1
			st.add_index(vc - 4)
			st.add_index(vc - 3)
			st.add_index(vc - 2)
			st.add_index(vc - 4)
			st.add_index(vc - 2)
			st.add_index(vc - 1)
	st.commit(mesh)
	return mesh

static func _face_rects(c: Dictionary, w: int, h: int, d: int) -> Array:
	var uv_v: Variant = c.get("uv", {})
	if uv_v is Dictionary and not (uv_v as Dictionary).has("box") and not (uv_v as Dictionary).is_empty():
		var pf: Dictionary = uv_v
		var out_pf: Array = []
		for f in ["north", "east", "south", "west", "up", "down"]:
			var r_v: Variant = pf.get(f, [0, 0, w, h])
			out_pf.append(r_v)
		return out_pf
	var bx: Array = (uv_v as Dictionary).get("box", [0, 0, w, h, d])
	var u := int(bx[0])
	var v := int(bx[1])
	return [
		[u + d, v + d, w, h],
		[u, v + d, d, h],
		[u + d + w + d, v + d, w, h],
		[u + d + w, v + d, d, h],
		[u + d, v, w, d],
		[u + d + w, v, w, d],
	]

static func _span(axis: Vector3, x0: float, x1: float, y0: float, y1: float,
		z0: float, z1: float) -> float:
	if absf(axis.x) > 0:
		return x1 - x0
	if absf(axis.y) > 0:
		return y1 - y0
	return z1 - z0

static func _build_player(anim: Dictionary, paths: Dictionary, bases: Dictionary) -> AnimationPlayer:
	var ap := AnimationPlayer.new()
	ap.name = "AnimationPlayer"
	var lib := AnimationLibrary.new()
	var rate := float(anim.get("sample_rate", 20))
	var anims: Dictionary = anim.get("animations", {})
	for name_v in anims.keys():
		var aname := String(name_v)
		var entry: Dictionary = anims[name_v]
		var a := Animation.new()
		var length := float(entry.get("length", 0))
		a.loop_mode = Animation.LOOP_LINEAR if bool(entry.get("loop", false)) else Animation.LOOP_NONE
		var tracks: Dictionary = entry.get("tracks", {})
		for bone_v in tracks.keys():
			var bone := String(bone_v)
			var key := bone.to_lower()
			if not paths.has(key):
				continue
			var data: Dictionary = tracks[bone_v]
			var last := _add_rot_track(a, data.get("rot"), paths[key], length, rate)
			length = maxf(length, last)
			last = _add_pos_track(a, data.get("pos"), paths[key],
				bases.get(key, Vector3.ZERO), length, rate)
			length = maxf(length, last)
			last = _add_scale_track(a, data.get("scale"), paths[key], length, rate)
			length = maxf(length, last)
		a.length = length
		lib.add_animation(aname, a)
	if not lib.has_animation("walk"):
		var walk := Animation.new()
		walk.loop_mode = Animation.LOOP_LINEAR
		lib.add_animation("walk", walk)
	ap.add_animation_library("", lib)
	return ap

static func _add_rot_track(a: Animation, frames_v: Variant, path: String, length: float,
		rate: float) -> float:
	if not (frames_v is Array) or (frames_v as Array).is_empty():
		return length
	var ti := a.add_track(Animation.TYPE_ROTATION_3D)
	a.track_set_path(ti, NodePath(path))
	var frames: Array = frames_v
	var last := length
	for f in range(frames.size()):
		var r: Array = frames[f]
		var e := Vector3(deg_to_rad(float(r[0])), deg_to_rad(float(r[1])), deg_to_rad(float(r[2])))
		var t := float(f) / rate
		a.rotation_track_insert_key(ti, t, Quaternion.from_euler(e))
		last = maxf(last, t)
	return last

static func _add_pos_track(a: Animation, frames_v: Variant, path: String, base: Vector3,
		length: float, rate: float) -> float:
	if not (frames_v is Array) or (frames_v as Array).is_empty():
		return length
	var ti := a.add_track(Animation.TYPE_POSITION_3D)
	a.track_set_path(ti, NodePath(path))
	var frames: Array = frames_v
	var last := length
	for f in range(frames.size()):
		var p: Array = frames[f]
		var t := float(f) / rate
		a.position_track_insert_key(ti, t, base + Vector3(float(p[0]) / 16, float(p[1]) / 16, float(p[2]) / 16))
		last = maxf(last, t)
	return last

static func _add_scale_track(a: Animation, frames_v: Variant, path: String, length: float,
		rate: float) -> float:
	if not (frames_v is Array) or (frames_v as Array).is_empty():
		return length
	var ti := a.add_track(Animation.TYPE_SCALE_3D)
	a.track_set_path(ti, NodePath(path))
	var frames: Array = frames_v
	var last := length
	for f in range(frames.size()):
		var s: Array = frames[f]
		var t := float(f) / rate
		a.scale_track_insert_key(ti, t, Vector3(float(s[0]), float(s[1]), float(s[2])))
		last = maxf(last, t)
	return last

static func apply_swing(root: Node3D, phase: float, amp: float) -> void:
	var ap := root.get_node_or_null(NodePath("AnimationPlayer")) as AnimationPlayer
	if ap != null and ap.has_animation("walk") and ap.get_animation("walk").get_track_count() > 0:
		return
	var s := sin(phase)
	var ll := root.find_child("leftLeg", true, false) as Node3D
	if ll != null:
		ll.rotation.x = s * amp
	var rl := root.find_child("rightLeg", true, false) as Node3D
	if rl != null:
		rl.rotation.x = -s * amp
	var la := root.find_child("leftArm", true, false) as Node3D
	if la != null:
		la.rotation.x = -s * amp * _ArmRatio
	var ra := root.find_child("rightArm", true, false) as Node3D
	if ra != null:
		ra.rotation.x = s * amp * _ArmRatio
	var q := 0
	for b_v in root.find_children("*", "Node3D", true, false):
		var m := _QuadLegRe.search(String((b_v as Node3D).name))
		if m == null:
			continue
		var sign_f := s if (m.get_string(1) == "left") == (m.get_string(2) in ["front", "fore"]) else -s
		if m.get_string(1) == "":
			sign_f = s if q % 2 == 0 else -s
			q += 1
		(b_v as Node3D).rotation.x = sign_f * amp
