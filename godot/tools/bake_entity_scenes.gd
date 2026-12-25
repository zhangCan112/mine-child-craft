extends Node3D

const _Builder := preload("res://mc_engine/internal/model_builder.gd")
const _EntityScript := preload("res://mc_engine/public/mc_entity.gd")

var _force := false

func _ready() -> void:
	call_deferred("_run")

func _run() -> void:
	var only := {}
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--only="):
			for id in a.substr(7).split(",", false):
				only[id] = true
		elif a == "--force":
			_force = true
	assert(Mc.packs.load("res://packs/vanilla"))
	var baked: Array[String] = []
	for def_v: Variant in Mc.entities._defs.values():
		var def: McEntityDef = def_v
		if def == null or def.kind != &"mob" or def.visual == null:
			continue
		var fid := _file_id(def.id)
		if not only.is_empty() and not only.has(fid):
			continue
		_bake_one(def, fid)
		baked.append(fid)
	baked.sort()
	print("[bake_entity_scenes] baked %d: %s" % [baked.size(), ", ".join(baked)])
	Mc.packs.unload(&"vanilla")
	await get_tree().process_frame
	get_tree().quit(0)

func _file_id(id: StringName) -> String:
	var s := String(id)
	return s.substr(s.rfind(":") + 1)

func _scale_override(fid: String) -> float:
	if fid == "slime":
		return 4.0
	if fid == "slime_medium":
		return 2.0
	if fid == "slime_small":
		return 1.0
	return -1.0

func _bake_one(def: McEntityDef, fid: String) -> void:
	var probe := (def.visual as PackedScene).instantiate() as Node3D
	assert(probe != null, "visual 实例化失败：%s" % def.id)
	var geo_path := String(probe.get_meta(&"geo_json", ""))
	var anim_path := String(probe.get_meta(&"anim_json", ""))
	var tex_path := String(probe.get_meta(&"texture", ""))
	if geo_path == "":
		var vis := probe.get_node_or_null(^"Visual") as Node3D
		if _force and vis != null:
			geo_path = String(vis.get_meta(&"geo_json", ""))
			anim_path = String(vis.get_meta(&"anim_json", ""))
			tex_path = String(vis.get_meta(&"texture", ""))
		if geo_path == "":
			var full: bool = probe is CharacterBody3D or probe.get("script") == _EntityScript
			assert(not full or vis != null,
				"%s.tscn 已是实体场景但缺 Visual 子节点（中途损坏）→ git 还原该文件后重烘" % fid)
			print("[bake_entity_scenes] skip（已烘）: %s" % fid)
			probe.free()
			return
	probe.free()
	var geo := _Builder.load_json(geo_path)
	var an := _Builder.load_json(anim_path)
	var tex: Texture2D = null
	if tex_path != "":
		tex = load(tex_path) as Texture2D
	var visual := _Builder.build(def.id, geo, an, tex, _scale_override(fid))
	visual.name = "Visual"
	visual.set_meta(&"geo_json", geo_path)
	visual.set_meta(&"anim_json", anim_path)
	visual.set_meta(&"texture", tex_path)
	var root := CharacterBody3D.new()
	root.name = fid.capitalize()
	root.set_script(_EntityScript)
	var col := CollisionShape3D.new()
	col.name = "Collision"
	if def.hitbox.x > def.hitbox.y:
		var bh := maxf(def.hitbox.y, 0.1)
		var box := BoxShape3D.new()
		box.size = Vector3(def.hitbox.x, bh, def.hitbox.x)
		col.shape = box
		col.position = Vector3(0, bh / 2, 0)
	else:
		var cap := CapsuleShape3D.new()
		cap.radius = def.hitbox.x / 2
		cap.height = maxf(def.hitbox.y, 0.1)
		col.shape = cap
		col.position = Vector3(0, cap.height / 2, 0)
	root.add_child(col)
	root.add_child(visual)
	for n in root.find_children("*", "", true, false):
		(n as Node).owner = root
	var packed := PackedScene.new()
	var err := packed.pack(root)
	assert(err == OK, "pack 失败：%s" % def.id)
	err = ResourceSaver.save(packed, "res://packs/vanilla/models/%s.tscn" % fid)
	assert(err == OK, "save 失败：%s" % def.id)
	root.free()
