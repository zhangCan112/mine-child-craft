extends RefCounted

static var _QuadLegRe: RegEx = RegEx.create_from_string("^(?i)(left|right)(front|hind|fore)(leg)?$|^leg[0-9]$")

const _ArmRatio := 0.8
const _ShadeSide := 0.85
const _ShadeSideLow := 0.72
const _ShadeDown := 0.55
const _EyesGrow := 0.004
const _StopBlend := 0.7
const _WingFreq := 0.8
const _TentFreq := 0.8
const _TentStep := 0.7
const _WingAmp := 0.9
const _TailAmp := 0.9
const _SpiderSway := 0.25
const _TentAmp := 0.25
const _RaiseSway := 0.25

const _Faces := [
	{"n": Vector3(0, 0, -1), "u": Vector3(-1, 0, 0), "v": Vector3(0, -1, 0)},
	{"n": Vector3(1, 0, 0), "u": Vector3(0, 0, -1), "v": Vector3(0, -1, 0)},
	{"n": Vector3(0, 0, 1), "u": Vector3(1, 0, 0), "v": Vector3(0, -1, 0)},
	{"n": Vector3(-1, 0, 0), "u": Vector3(0, 0, 1), "v": Vector3(0, -1, 0)},
	{"n": Vector3(0, 1, 0), "u": Vector3(-1, 0, 0), "v": Vector3(0, 0, 1)},
	{"n": Vector3(0, -1, 0), "u": Vector3(-1, 0, 0), "v": Vector3(0, 0, -1)},
]

const _FaceKeys := ["north", "east", "south", "west", "up", "down"]

static func load_json(path: String) -> Dictionary:
	var txt := FileAccess.get_file_as_string(path)
	if txt.is_empty():
		return {}
	var v: Variant = JSON.parse_string(txt)
	return v if v is Dictionary else {}

static func _px(pos: Vector3) -> Vector3:
	return Vector3(-pos.x / 16, pos.y / 16, pos.z / 16)

static func _bedrock_basis(rv: Array) -> Basis:
	var rx := deg_to_rad(-float(rv[0]))
	var ry := deg_to_rad(-float(rv[1]))
	var rz := deg_to_rad(float(rv[2]))
	return Basis.from_euler(Vector3(rx, ry, rz), EULER_ORDER_XYZ)

static func _rot_zero(rv: Array) -> bool:
	return is_zero_approx(float(rv[0])) and is_zero_approx(float(rv[1])) \
		and is_zero_approx(float(rv[2]))

static func build(id: StringName, geo: Dictionary, anim: Dictionary, texture: Texture2D,
		scale_override := -1.0) -> Node3D:
	var root := Node3D.new()
	root.name = "visual"
	root.set_meta(&"model_id", id)
	if geo.has("arm_pose"):
		root.set_meta(&"arm_pose", String(geo["arm_pose"]))
	var mscale := scale_override
	if mscale < 0:
		mscale = float(geo.get("model_scale", 1.0))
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
	var dt_v: Variant = geo.get("default_tint")
	if dt_v is Array and (dt_v as Array).size() >= 3:
		mat.albedo_color = Color(float((dt_v as Array)[0]), float((dt_v as Array)[1]),
			float((dt_v as Array)[2]), 1.0)
	var mat_alpha := StandardMaterial3D.new()
	mat_alpha.albedo_texture = mat.albedo_texture
	mat_alpha.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat_alpha.cull_mode = BaseMaterial3D.CULL_BACK
	mat_alpha.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_alpha.vertex_color_use_as_albedo = true
	mat_alpha.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var pivots := {}
	var nodes := {}
	var paths := {}
	var bases := {}
	var bone_dicts := {}
	var part_mats := {}
	var has_left_leg := false
	var has_right_arm := false
	var has_quad_leg := false
	for b_v in geo.get("bones", []):
		var b: Dictionary = b_v
		var bname := String(b.get("name", ""))
		var bone := Node3D.new()
		bone.name = bname
		var pv: Array = b.get("pivot", [0, 0, 0])
		pivots[bname] = Vector3(float(pv[0]), float(pv[1]), float(pv[2]))
		nodes[bname] = bone
		bone_dicts[bname] = b
	for b_v in geo.get("bones", []):
		var b: Dictionary = b_v
		var bname := String(b.get("name", ""))
		var bone := nodes[bname] as Node3D
		var pivot: Vector3 = pivots[bname]
		var parent: Node3D = root
		var parent_pivot := Vector3.ZERO
		var pname := String(b.get("parent", ""))
		if pname != "" and nodes.has(pname):
			parent = nodes[pname] as Node3D
			parent_pivot = pivots[pname]
			bone.position = (_px(pivot) - _px(parent_pivot)) * mscale
		else:
			bone.position = _px(pivot) * mscale
		var rv: Array = b.get("rotation", [0, 0, 0])
		bone.basis = _bedrock_basis(rv)
		parent.add_child(bone)
		paths[bname.to_lower()] = _bone_path(bname, pname, bone_dicts)
		bases[bname.to_lower()] = bone.position
		if bname == "leftLeg":
			has_left_leg = true
		elif bname == "rightArm":
			has_right_arm = true
		has_quad_leg = has_quad_leg or _QuadLegRe.search(bname) != null
		if bool(b.get("hidden", false)):
			bone.visible = false
		var cubes: Array = b.get("cubes", [])
		if cubes.is_empty():
			continue
		var mi := MeshInstance3D.new()
		mi.name = bname + "_mesh"
		var bind_rot: Array = b.get("bind_pose_rotation", [0, 0, 0])
		mi.mesh = _build_cubes(cubes, pivot, tex_size, bind_rot, mscale, 0)
		var bt := String(b.get("bone_texture", ""))
		if bt != "" and ResourceLoader.exists(bt):
			var aux := StandardMaterial3D.new()
			var btex := load(bt) as Texture2D
			if btex != null:
				aux.albedo_texture = btex
			aux.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
			aux.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			aux.cull_mode = BaseMaterial3D.CULL_DISABLED
			if bool(b.get("translucent", false)):
				aux.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			else:
				aux.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
			mi.material_override = aux
			mi.set_meta(&"aux_mat", true)
		else:
			var tp := String(b.get("tint_part", ""))
			if tp != "":
				var key := StringName(tp)
				if not part_mats.has(key):
					part_mats[key] = mat.duplicate()
				mi.material_override = part_mats[key] as StandardMaterial3D
				mi.set_meta(&"tint_part", key)
			elif bool(b.get("translucent", false)):
				mi.material_override = mat_alpha
				mi.set_meta(&"translucent", true)
			else:
				mi.material_override = mat
		bone.add_child(mi)
	root.set_meta(&"humanoid", (has_left_leg and has_right_arm) or has_quad_leg)
	root.add_child(_build_player(anim, paths, bases))
	_add_emissive(root, geo, bone_dicts, pivots, tex_size, mscale)
	return root

static func _bone_path(bname: String, pname: String, bone_dicts: Dictionary) -> String:
	var chain := [bname]
	var walk := pname
	while walk != "" and bone_dicts.has(walk) and not chain.has(walk):
		chain.append(walk)
		walk = String((bone_dicts[walk] as Dictionary).get("parent", ""))
	chain.reverse()
	return "/".join(chain)

static func _add_emissive(root: Node3D, geo: Dictionary, bone_dicts: Dictionary,
		pivots: Dictionary, tex_size: Vector2i, mscale: float) -> void:
	var epath := String(geo.get("emissive_texture", ""))
	if epath == "" or not ResourceLoader.exists(epath):
		return
	var etex := load(epath) as Texture2D
	if etex == null:
		return
	var host := "head"
	if not bone_dicts.has(host):
		host = "body"
	if not bone_dicts.has(host):
		return
	var hb: Dictionary = bone_dicts[host]
	var cubes: Array = hb.get("cubes", [])
	if cubes.is_empty():
		return
	var host_node := root.find_child(host, true, false) as Node3D
	if host_node == null:
		return
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = etex
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var mi := MeshInstance3D.new()
	mi.name = "emissive_eyes_mesh"
	var bind_rot: Array = hb.get("bind_pose_rotation", [0, 0, 0])
	mi.mesh = _build_cubes(cubes, pivots[host], tex_size, bind_rot, mscale, _EyesGrow)
	mi.material_override = mat
	mi.set_meta(&"emissive", true)
	host_node.add_child(mi)

static func _build_cubes(cubes: Array, pivot: Vector3, tex_size: Vector2i, bind_rot: Array,
		mscale: float, grow: float) -> ArrayMesh:
	var st := SurfaceTool.new()
	var mesh := ArrayMesh.new()
	if cubes.is_empty():
		return mesh
	var rel := _px(pivot)
	var has_bind := not _rot_zero(bind_rot)
	var bind_b := Basis.IDENTITY
	if has_bind:
		bind_b = _bedrock_basis(bind_rot)
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var vc := 0
	for c_v in cubes:
		var c: Dictionary = c_v
		var o: Array = c.get("origin", [0, 0, 0])
		var s: Array = c.get("size", [0, 0, 0])
		var inf := float(c.get("inflate", 0)) / 16 + grow
		var x0 := -(float(o[0]) + float(s[0])) / 16 - inf
		var x1 := -float(o[0]) / 16 + inf
		var y0 := float(o[1]) / 16 - inf
		var y1 := (float(o[1]) + float(s[1])) / 16 + inf
		var z0 := float(o[2]) / 16 - inf
		var z1 := (float(o[2]) + float(s[2])) / 16 + inf
		var rects := _face_rects(c, int(s[0]), int(s[1]), int(s[2]))
		var mirror := bool(c.get("mirror_uv", false))
		var cube_rot: Array = c.get("rotation", [0, 0, 0])
		var has_cube_rot := not _rot_zero(cube_rot)
		var cube_b := Basis.IDENTITY
		var cube_c := rel
		if has_cube_rot:
			cube_b = _bedrock_basis(cube_rot)
			var cp_v: Variant = c.get("pivot", null)
			if cp_v is Array:
				var cp: Array = cp_v
				cube_c = _px(Vector3(float(cp[0]), float(cp[1]), float(cp[2])))
		for fi in range(6):
			var face: Dictionary = _Faces[fi]
			var n: Vector3 = face["n"]
			var ua: Vector3 = face["u"]
			var va: Vector3 = face["v"]
			var rect: Array = rects[fi]
			var rw := float(rect[2])
			var rh := float(rect[3])
			var du := _span(ua, x0, x1, y0, y1, z0, z1)
			var dv := _span(va, x0, x1, y0, y1, z0, z1)
			if du <= 0 or dv <= 0 or (rw == 0 and rh == 0):
				continue
			var center := Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2) \
				+ Vector3(n.x * (x1 - x0) / 2, n.y * (y1 - y0) / 2, n.z * (z1 - z0) / 2)
			var p00 := center - ua * (du / 2) - va * (dv / 2)
			var tu := ua * du
			var tv := va * dv
			var ru := float(rect[0])
			var rvv := float(rect[1])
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
			var rn := n
			if has_cube_rot:
				rn = cube_b * rn
			if has_bind:
				rn = bind_b * rn
			rn = rn.normalized()
			var sh := _ShadeSideLow
			if rn.y > 0.5:
				sh = 1.0
			elif rn.y < -0.5:
				sh = _ShadeDown
			elif absf(rn.z) >= absf(rn.x):
				sh = _ShadeSide
			st.set_color(Color(sh, sh, sh, 1.0))
			for i in range(4):
				var p := corners[i] as Vector3
				if has_cube_rot:
					p = cube_c + cube_b * (p - cube_c)
				if has_bind:
					p = rel + bind_b * (p - rel)
				var uv: Vector2 = uvs[i]
				if mirror:
					uv = Vector2(2 * ru + rw - uv.x, uv.y)
				st.set_normal(rn)
				st.set_uv(Vector2(uv.x / tex_size.x, uv.y / tex_size.y))
				st.add_vertex((p - rel) * mscale)
				vc += 1
			st.add_index(vc - 4)
			st.add_index(vc - 3)
			st.add_index(vc - 2)
			st.add_index(vc - 4)
			st.add_index(vc - 2)
			st.add_index(vc - 1)
	if vc > 0:
		st.commit(mesh)
	return mesh

static func _face_rects(c: Dictionary, w: int, h: int, d: int) -> Array:
	var uv_v: Variant = c.get("uv", {})
	if uv_v is Dictionary:
		var ud: Dictionary = uv_v
		if ud.has("faces") and (ud["faces"] is Dictionary):
			var pf: Dictionary = ud["faces"]
			var out: Array = []
			for f in _FaceKeys:
				var r_v: Variant = pf.get(f, null)
				if r_v is Array and (r_v as Array).size() >= 4:
					out.append(r_v)
				elif r_v is Dictionary:
					var rd: Dictionary = r_v
					var fu: Variant = rd.get("uv", null)
					var fs: Variant = rd.get("uv_size", null)
					if fu is Array and (fu as Array).size() >= 2 \
							and fs is Array and (fs as Array).size() >= 2:
						out.append([fu[0], fu[1], fs[0], fs[1]])
					else:
						out.append([0, 0, 0, 0])
				else:
					out.append([0, 0, 0, 0])
			return out
		if not ud.has("box") and not ud.is_empty():
			var out_pf: Array = []
			for f in _FaceKeys:
				out_pf.append(ud.get(f, [0, 0, w, h]))
			return out_pf
		return _box_rects(ud.get("box", [0, 0, w, h, d]), w, h, d)
	if uv_v is Array and (uv_v as Array).size() >= 2:
		var av: Array = uv_v
		return _box_rects([av[0], av[1], w, h, d], w, h, d)
	return _box_rects([0, 0, w, h, d], w, h, d)

static func _box_rects(bx: Array, w: int, h: int, d: int) -> Array:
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
	var frames: Array = frames_v
	var n := frames.size()
	var last := maxf(length, float(n - 1) / rate)
	var vals: Array[Quaternion] = []
	vals.resize(n)
	for f in range(n):
		vals[f] = _bedrock_basis(frames[f] as Array).get_rotation_quaternion()
	var ti := a.add_track(Animation.TYPE_ROTATION_3D)
	a.track_set_path(ti, NodePath(path))
	var eps := 1.0 / float(1000) / float(2)
	var keep := _decimate_quat(vals, eps)
	for idx in keep:
		a.rotation_track_insert_key(ti, float(idx) / rate, vals[idx])
	return last

static func _add_pos_track(a: Animation, frames_v: Variant, path: String, base: Vector3,
		length: float, rate: float) -> float:
	if not (frames_v is Array) or (frames_v as Array).is_empty():
		return length
	var frames: Array = frames_v
	var n := frames.size()
	var last := maxf(length, float(n - 1) / rate)
	var vals: Array[Vector3] = []
	vals.resize(n)
	for f in range(n):
		var p: Array = frames[f]
		vals[f] = base + Vector3(float(p[0]) / 16, float(p[1]) / 16, float(p[2]) / 16)
	var ti := a.add_track(Animation.TYPE_POSITION_3D)
	a.track_set_path(ti, NodePath(path))
	var eps := 1.0 / float(1000) / float(2)
	var keep := _decimate_vec3(vals, eps)
	for idx in keep:
		a.position_track_insert_key(ti, float(idx) / rate, vals[idx])
	return last

static func _add_scale_track(a: Animation, frames_v: Variant, path: String, length: float,
		rate: float) -> float:
	if not (frames_v is Array) or (frames_v as Array).is_empty():
		return length
	var frames: Array = frames_v
	var n := frames.size()
	var last := maxf(length, float(n - 1) / rate)
	var vals: Array[Vector3] = []
	vals.resize(n)
	for f in range(n):
		var s: Array = frames[f]
		vals[f] = Vector3(float(s[0]), float(s[1]), float(s[2]))
	var ti := a.add_track(Animation.TYPE_SCALE_3D)
	a.track_set_path(ti, NodePath(path))
	var eps := 1.0 / float(1000) / float(2)
	var keep := _decimate_vec3(vals, eps)
	for idx in keep:
		a.scale_track_insert_key(ti, float(idx) / rate, vals[idx])
	return last

static func _decimate_quat(vals: Array[Quaternion], eps: float) -> PackedInt32Array:
	var n := vals.size()
	if n <= 1:
		return PackedInt32Array([0])
	var all_same := true
	var q0 := vals[0]
	for i in range(1, n):
		if 1.0 - absf(q0.dot(vals[i])) > eps * eps:
			all_same = false
			break
	if all_same:
		return PackedInt32Array([0])
	var out := PackedInt32Array([0])
	var anchor := 0
	var tol := eps * eps
	for i in range(2, n):
		var qa := vals[anchor]
		var qb := vals[i]
		var span := float(i - anchor)
		var ok := true
		for j in range(anchor + 1, i):
			var qm := qa.slerp(qb, float(j - anchor) / span)
			if 1.0 - absf(qm.dot(vals[j])) > tol:
				ok = false
				break
		if not ok:
			out.append(i - 1)
			anchor = i - 1
	if anchor != n - 1:
		out.append(n - 1)
	return out

static func _decimate_vec3(vals: Array[Vector3], eps: float) -> PackedInt32Array:
	var n := vals.size()
	if n <= 1:
		return PackedInt32Array([0])
	var all_same := true
	var v0 := vals[0]
	var tol := eps * eps
	for i in range(1, n):
		if v0.distance_squared_to(vals[i]) > tol:
			all_same = false
			break
	if all_same:
		return PackedInt32Array([0])
	var out := PackedInt32Array([0])
	var anchor := 0
	for i in range(2, n):
		var va := vals[anchor]
		var vb := vals[i]
		var span := float(i - anchor)
		var ok := true
		for j in range(anchor + 1, i):
			var vm := va.lerp(vb, float(j - anchor) / span)
			if vm.distance_squared_to(vals[j]) > tol:
				ok = false
				break
		if not ok:
			out.append(i - 1)
			anchor = i - 1
	if anchor != n - 1:
		out.append(n - 1)
	return out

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
			sign_f = s if q == 0 or q == 3 else -s
			q += 1
		(b_v as Node3D).rotation.x = sign_f * amp

static func collect_rig(root: Node3D) -> Dictionary:
	var rig := {
		"ap": null,
		"has_walk_tracks": false,
		"head": null,
		"head_base_rot": Vector3.ZERO,
		"body": null,
		"body_base_rot": Vector3.ZERO,
		"biped": [],
		"biped_base": [],
		"quad": [],
		"quad_base": [],
		"spider_legs": [],
		"spider_base": [],
		"wings": [],
		"wing_base": [],
		"tail": null,
		"tail_base": Vector3.ZERO,
		"tentacles": [],
		"tentacle_base": [],
		"model_id": String(root.get_meta(&"model_id", &"")),
		"arm_pose": String(root.get_meta(&"arm_pose", &"")),
		"_legs": [],
		"_legs_named": [],
		"_biped": {},
	}
	_collect_rig(root, rig)
	_resolve_legs(rig)
	_resolve_biped(rig)
	rig.erase("_legs")
	rig.erase("_legs_named")
	rig.erase("_biped")
	return rig

static func _collect_rig(node: Node, rig: Dictionary) -> void:
	for c_v in node.get_children():
		var c: Node = c_v
		if c is AnimationPlayer:
			var ap := c as AnimationPlayer
			rig["ap"] = ap
			rig["has_walk_tracks"] = ap.has_animation("walk") \
				and ap.get_animation("walk").get_track_count() > 0
			continue
		if not (c is Node3D) or (c is MeshInstance3D):
			continue
		var n3 := c as Node3D
		_classify_bone(n3, rig)
		_collect_rig(n3, rig)

static func _classify_bone(n3: Node3D, rig: Dictionary) -> void:
	var low := String(n3.name).to_lower()
	var base := n3.rotation
	if low == "head":
		rig["head"] = n3
		rig["head_base_rot"] = base
		return
	if low == "body" or low == "body0":
		rig["body"] = n3
		rig["body_base_rot"] = base
		return
	var d := _leg_digit(low)
	if d >= 0:
		var legs: Array = rig["_legs"]
		legs.append({"n": n3, "b": base, "d": d})
		return
	var slot := _leg_slot(low)
	if slot >= 0:
		var named: Array = rig["_legs_named"]
		named.append({"n": n3, "b": base, "s": slot})
		return
	var w := _wing_slot(low)
	if w >= 0:
		var wings: Array = rig["wings"]
		var wing_base: Array = rig["wing_base"]
		wings.append(n3)
		wing_base.append(base)
		return
	if _is_tail(low):
		if rig["tail"] == null:
			rig["tail"] = n3
			rig["tail_base"] = base
		return
	var t := _tentacle_index(low)
	if t >= 0:
		var tents: Array = rig["tentacles"]
		var tent_base: Array = rig["tentacle_base"]
		tents.append(n3)
		tent_base.append(base)
		return
	if low == "leftleg" or low == "rightleg" or low == "leftarm" or low == "rightarm":
		var bp: Dictionary = rig["_biped"]
		bp[low] = n3

static func _resolve_legs(rig: Dictionary) -> void:
	var legs: Array = rig["_legs"]
	var spider := false
	for e_v in legs:
		var e: Dictionary = e_v
		if int(e["d"]) >= 4:
			spider = true
			break
	var quad: Array = rig["quad"]
	var quad_base: Array = rig["quad_base"]
	if spider:
		var spider_legs: Array = rig["spider_legs"]
		var spider_base: Array = rig["spider_base"]
		var digits: Array = []
		for e_v in legs:
			var e: Dictionary = e_v
			digits.append(int(e["d"]))
		digits.sort()
		for d_v in digits:
			var d := int(d_v)
			for e_v in legs:
				var e: Dictionary = e_v
				if int(e["d"]) == d:
					spider_legs.append(e["n"])
					spider_base.append(e["b"])
					break
		return
	quad.resize(4)
	quad_base.resize(4)
	for e_v in legs:
		var e: Dictionary = e_v
		quad[int(e["d"])] = e["n"]
		quad_base[int(e["d"])] = e["b"]
	for e_v in rig["_legs_named"]:
		var e: Dictionary = e_v
		quad[int(e["s"])] = e["n"]
		quad_base[int(e["s"])] = e["b"]

static func _resolve_biped(rig: Dictionary) -> void:
	var bp: Dictionary = rig["_biped"]
	if not (bp.has("leftleg") and bp.has("rightleg")):
		return
	var parts: Array = rig["biped"]
	var pb: Array = rig["biped_base"]
	for key in ["leftleg", "rightleg", "leftarm", "rightarm"]:
		var node: Node3D = bp.get(key, null)
		parts.append(node)
		pb.append(node.rotation if node != null else Vector3.ZERO)

static func _leg_digit(low: String) -> int:
	var flat := low.replace("_", "").replace("-", "")
	if flat.begins_with("leg") and flat.length() == 4:
		var d := flat.substr(3, 1)
		if d >= "0" and d <= "9":
			return int(d)
	return -1

static func _leg_slot(low: String) -> int:
	var flat := low.replace("_", "").replace("-", "").replace("leg", "").replace("foot", "")
	if flat == "fl" or flat == "fr" or flat == "bl" or flat == "br":
		if flat == "fl":
			return 0
		if flat == "fr":
			return 1
		if flat == "bl":
			return 2
		return 3
	var left := flat.contains("left") or flat.ends_with("l")
	var right := flat.contains("right") or flat.ends_with("r")
	var front := flat.contains("front") or flat.contains("fore")
	var back := flat.contains("back") or flat.contains("hind") or flat.contains("rear")
	if left == right or front == back:
		return -1
	if front:
		return 0 if left else 1
	return 2 if left else 3

static func _wing_slot(low: String) -> int:
	var flat := low.replace("_", "").replace("-", "")
	if not flat.contains("wing"):
		return -1
	if flat.contains("left") or flat.ends_with("0"):
		return 0
	if flat.contains("right") or flat.ends_with("1"):
		return 1
	return -1

static func _is_tail(low: String) -> bool:
	var flat := low.replace("_", "").replace("-", "")
	return flat == "tail" or flat == "tailfin" or flat == "tail1"

static func _tentacle_index(low: String) -> int:
	var flat := low.replace("_", "").replace("-", "")
	if flat.begins_with("tentacle") and flat.length() > 8:
		var d := flat.substr(8)
		if d.length() == 1 and d >= "0" and d <= "9":
			return int(d)
	return -1

static func apply_rig_pose(rig: Dictionary, phase: float, amp: float, moving: bool,
		opts: Dictionary = {}) -> void:
	if not bool(rig.get("has_walk_tracks", false)):
		_pose_biped(rig, phase, amp, moving, opts)
		_pose_quad(rig, phase, amp, moving)
		_pose_spider(rig, phase, amp, moving)
	_pose_wings(rig, moving, opts)
	_pose_tail(rig, phase, amp, moving)
	_pose_tentacles(rig, opts)

static func _pose_biped(rig: Dictionary, phase: float, amp: float, moving: bool,
		opts: Dictionary) -> void:
	var parts: Array = rig.get("biped", [])
	var bases: Array = rig.get("biped_base", [])
	if parts.size() < 4 or bases.size() < 4:
		return
	var s := sin(phase)
	var at := clampf(float(opts.get("attack_t", 0)), 0, 1)
	var pose_raise := String(rig.get("arm_pose", "")) == "raise"
	var aiming := bool(opts.get("aiming", false))
	var chop := amp + amp * 0.5
	for i in range(2):
		var leg := parts[i] as Node3D
		if leg == null:
			continue
		var b := bases[i] as Vector3
		if moving:
			var sign_f := 1.0 if i == 0 else -1.0
			leg.rotation = Vector3(b.x + sign_f * s * amp, b.y, b.z)
		else:
			leg.rotation = _blend_rot(leg.rotation, b)
	for i in range(2):
		var arm := parts[i + 2] as Node3D
		if arm == null:
			continue
		var b := bases[i + 2] as Vector3
		var swing := (-1.0 if i == 0 else 1.0) * s * amp * _ArmRatio
		var lift := b.x if pose_raise else b.x + PI / 2
		var tx := b.x
		if aiming:
			tx = b.x + PI / 2
		elif pose_raise:
			tx = lift + (swing * _RaiseSway if moving else 0)
		elif moving:
			tx = b.x + swing
		elif at <= 0:
			tx = lerpf(arm.rotation.x, b.x, _StopBlend)
		if at > 0 and i == 1:
			tx = lift - chop * cos(at * PI) if aiming or pose_raise \
					else b.x + chop * cos(at * PI)
		arm.rotation = Vector3(tx, b.y, b.z)

static func _pose_quad(rig: Dictionary, phase: float, amp: float, moving: bool) -> void:
	var quad: Array = rig.get("quad", [])
	var bases: Array = rig.get("quad_base", [])
	if quad.size() < 4 or bases.size() < 4:
		return
	var s := sin(phase)
	for i in range(4):
		var leg := quad[i] as Node3D
		if leg == null:
			continue
		var b := bases[i] as Vector3
		if moving:
			var sign_f := 1.0 if i == 0 or i == 3 else -1.0
			leg.rotation = Vector3(b.x + sign_f * s * amp, b.y, b.z)
		else:
			leg.rotation = _blend_rot(leg.rotation, b)

static func _pose_spider(rig: Dictionary, phase: float, amp: float, moving: bool) -> void:
	var legs: Array = rig.get("spider_legs", [])
	var bases: Array = rig.get("spider_base", [])
	if legs.is_empty():
		return
	var s := sin(phase)
	var n := mini(legs.size(), bases.size())
	for i in range(n):
		var leg := legs[i] as Node3D
		if leg == null:
			continue
		var b := bases[i] as Vector3
		if moving:
			var k := 1.0 if i % 2 == 0 else -1.0
			leg.rotation = Vector3(b.x, b.y + k * s * amp * _SpiderSway,
				b.z - k * s * amp * _SpiderSway)
		else:
			leg.rotation = _blend_rot(leg.rotation, b)

static func _pose_wings(rig: Dictionary, moving: bool, opts: Dictionary) -> void:
	var wings: Array = rig.get("wings", [])
	var bases: Array = rig.get("wing_base", [])
	if wings.is_empty():
		return
	if not (moving or bool(opts.get("airborne", false))):
		var wn := mini(wings.size(), bases.size())
		for i in range(wn):
			var w := wings[i] as Node3D
			if w != null:
				w.rotation = _blend_rot(w.rotation, bases[i] as Vector3)
		return
	var flap := sin(float(opts.get("tick", 0)) * _WingFreq) * _WingAmp
	var n := mini(wings.size(), bases.size())
	for i in range(n):
		var w := wings[i] as Node3D
		if w == null:
			continue
		var b := bases[i] as Vector3
		var k := 1.0 if i % 2 == 0 else -1.0
		w.rotation = Vector3(b.x, b.y, b.z + k * flap)

static func _pose_tail(rig: Dictionary, phase: float, amp: float, moving: bool) -> void:
	var tail := rig.get("tail") as Node3D
	if tail == null:
		return
	var b := rig.get("tail_base") as Vector3
	if moving:
		tail.rotation = Vector3(b.x, b.y + sin(phase) * amp * _TailAmp, b.z)
	else:
		tail.rotation = _blend_rot(tail.rotation, b)

static func _pose_tentacles(rig: Dictionary, opts: Dictionary) -> void:
	var tents: Array = rig.get("tentacles", [])
	var bases: Array = rig.get("tentacle_base", [])
	if tents.is_empty():
		return
	var t := float(opts.get("tick", 0))
	var n := mini(tents.size(), bases.size())
	for i in range(n):
		var tn := tents[i] as Node3D
		if tn == null:
			continue
		var b := bases[i] as Vector3
		tn.rotation = Vector3(b.x + sin(t * _TentFreq + float(i) * _TentStep) * _TentAmp,
			b.y, b.z)

static func _blend_rot(cur: Vector3, base: Vector3) -> Vector3:
	return Vector3(lerpf(cur.x, base.x, _StopBlend), lerpf(cur.y, base.y, _StopBlend),
		lerpf(cur.z, base.z, _StopBlend))
