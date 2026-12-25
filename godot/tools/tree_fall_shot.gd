extends Node3D

const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")
const _M3 := preload("res://packs/vanilla/m3_behaviors.gd")
const VANILLA := "res://packs/vanilla"
const BASE_Y: int = 120
const STONE_ID: StringName = &"minecraft:stone"
const OAK_LOG: StringName = &"minecraft:oak_log"
const OAK_LEAVES: StringName = &"minecraft:oak_leaves"
const BAMBOO: StringName = &"minecraft:bamboo"
const CACTUS: StringName = &"minecraft:cactus"

func _ready() -> void:
	get_tree().create_timer(120.0).timeout.connect(func() -> void:
		print("TREE_FALL_SHOT_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("TREE_FALL_SHOT_EXIT code=", code)
	get_tree().quit(code)

func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return def_v

func _fail(reason: String) -> int:
	print("TREE_FALL_SHOT_FAIL " + reason)
	return 1

func _seed_for_h(target: int) -> int:
	for s in range(1, 400):
		var r := RandomNumberGenerator.new()
		r.seed = s
		if r.randi_range(4, 6) == target:
			return s
	return 1

func _spawn_fall(origin: Vector3i, members: Array) -> void:
	var n: Node3D = _TreeFallVisual.new()
	n.setup(origin, members)
	add_child(n)

func _check_edit(ok: bool) -> void:
	if not ok:
		print("TREE_FALL_SHOT_FAIL edit failed")

func _spawn_column(x: int, z: int, count: int, id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	_check_edit(Mc.world.edit(Vector3i(x, BASE_Y - 1, z), Mc.blocks.state(STONE_ID), &"generation"))
	var st := Mc.blocks.state(id)
	for i in range(count):
		var p := Vector3i(x, BASE_Y + i, z)
		_check_edit(Mc.world.edit(p, st, &"generation"))
		out.append(p)
	return out

func _run() -> int:
	var out_dir := _arg("out", "res://test-results/tree_fall")
	if out_dir.begins_with("res://"):
		out_dir = ProjectSettings.globalize_path(out_dir)
	if not Mc.packs.load(VANILLA):
		return _fail("vanilla 包载入失败")
	Mc.world._set_seed(1)
	Mc.world._gen_chunk(0, 0)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.45, 0.68, 0.95)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1, 1, 1)
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var base := Vector3i(3, BASE_Y, 3)
	var rng := RandomNumberGenerator.new()
	rng.seed = _seed_for_h(5)
	_M3._grow_oak(base, rng)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	var logs: Array[Vector3i] = []
	for i in range(5):
		logs.append(base + Vector3i(0, i, 0))
	var tree_members: Array[Vector3i] = []
	for i in range(5):
		if i != 2:
			tree_members.append(logs[i])
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			for dy in range(2, 9):
				var c := Vector3i(base.x + dx, base.y + dy, base.z + dz)
				if Mc.world.get_block(c).def_id == OAK_LEAVES:
					tree_members.append(c)
	_spawn_fall(logs[2], tree_members)
	var bam := _spawn_column(9, 3, 4, BAMBOO)
	var bam_members: Array[Vector3i] = [bam[0], bam[2], bam[3]]
	_spawn_fall(bam[1], bam_members)
	var cac := _spawn_column(12, 3, 3, CACTUS)
	_spawn_fall(cac[1], [cac[0], cac[2]])
	Mc.world._flush_edits()
	var cam := Camera3D.new()
	cam.fov = 55.0
	add_child(cam)
	cam.look_at_from_position(Vector3(8.0, 123.2, 15.0), Vector3(8.0, 122.6, 4.0), Vector3.UP)
	cam.current = true
	await get_tree().process_frame
	await get_tree().create_timer(0.5).timeout
	var ok1: bool = await _shot(out_dir + "/fall_mid.png")
	if not ok1:
		return _fail("fall_mid 截图为空")
	await get_tree().create_timer(0.42).timeout
	var ok2: bool = await _shot(out_dir + "/fall_fade.png")
	if not ok2:
		return _fail("fall_fade 截图为空")
	return 0

func _shot(path: String) -> bool:
	await RenderingServer.frame_post_draw
	var fades: Array = []
	for c in get_children():
		if c is Node3D and (c as Node3D).get_child_count() > 0:
			var mi := (c as Node3D).get_child(0) as MeshInstance3D
			if mi != null and mi.mesh is ArrayMesh:
				var mat := (mi.mesh as ArrayMesh).surface_get_material(0) as ShaderMaterial
				if mat != null:
					fades.append(str(mat.get_shader_parameter(&"fade")))
	print("TREE_FALL_SHOT_FADE t=%.2f %s" % [Time.get_ticks_msec() / 1000.0, str(fades)])
	var img := get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return false
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return false
	print("TREE_FALL_SHOT_OK %s %dx%d" % [path, img.get_width(), img.get_height()])
	return true
