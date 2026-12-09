## bake_entity_scenes.gd — tools
## 职责：R3-02 C1 烘焙——把 mob def 的 packs/vanilla/models/<id>.tscn 从「1 节点薄壳 + metadata」升级为全实体场景：
##   根 CharacterBody3D 挂 mc_entity.gd（McEntity）+ Collision（def.hitbox 胶囊，口径同 mc_entity._build_collision）
##   + Visual（internal/model_builder 现建模型树整体烘入；geo/anim/texture 元数据留 Visual 节点作原料溯源）。
##   用法：--headless --path godot res://tools/bake_entity_scenes.tscn [--only=zombie,creeper]；幂等重烘（已烘跳过）。
## interface: _ready()（批处理 + quit）
## 依赖: Mc 门面、packs/vanilla、internal/model_builder（tools 不在 T8 扫描域，白盒读 Mc.entities._defs）
## 可测性: 产物由 tests/unit/test_entity_scenes.gd 断言；场景根类型 CharacterBody3D 是 spawn 路径判别键
## 禁止事项: 不进导出（export_presets 排除 tools/*）；不改引擎代码；JSON geo/anim 仍是唯一原料，改 JSON 重烘
extends Node3D

const _Builder := preload("res://mc_engine/internal/model_builder.gd")
const _EntityScript := preload("res://mc_engine/public/mc_entity.gd")


func _ready() -> void:
	var only := {}
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--only="):
			for id in a.substr(7).split(",", false):
				only[id] = true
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
	get_tree().quit()


func _file_id(id: StringName) -> String:
	var s := String(id)
	return s.substr(s.rfind(":") + 1)


# 薄壳 metadata → 原料路径 → 现建 visual → 组根 + Collision + Visual → 覆盖保存
func _bake_one(def: McEntityDef, fid: String) -> void:
	var probe := (def.visual as PackedScene).instantiate() as Node3D
	assert(probe != null, "visual 实例化失败：%s" % def.id)
	var geo_path := String(probe.get_meta(&"geo_json", ""))
	var anim_path := String(probe.get_meta(&"anim_json", ""))
	var tex_path := String(probe.get_meta(&"texture", ""))
	if geo_path == "":
		# 根无 geo_json metadata：已是实体场景（完整 = 有 Visual 子节点 → 幂等跳过；
		# 无 Visual = 中途损坏，须 git 还原后重烘）
		var full: bool = probe is CharacterBody3D or probe.get("script") == _EntityScript
		assert(not full or probe.get_node_or_null(^"Visual") != null,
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
	var visual := _Builder.build(def.id, geo, an, tex)
	visual.name = "Visual"
	visual.set_meta(&"geo_json", geo_path)
	visual.set_meta(&"anim_json", anim_path)
	visual.set_meta(&"texture", tex_path)
	var root := CharacterBody3D.new()
	root.name = fid.capitalize()
	root.set_script(_EntityScript)
	var col := CollisionShape3D.new()
	col.name = "Collision"
	var cap := CapsuleShape3D.new()
	cap.radius = def.hitbox.x / 2
	cap.height = maxf(def.hitbox.y, 0.1)
	col.shape = cap
	col.position = Vector3(0, cap.height / 2, 0)
	root.add_child(col)
	root.add_child(visual)
	# pack() 只收 owner == 根 的节点（树外节点 owner 为 null，必须显式指到根）
	for n in root.find_children("*", "", true, false):
		(n as Node).owner = root
	var packed := PackedScene.new()
	var err := packed.pack(root)
	assert(err == OK, "pack 失败：%s" % def.id)
	err = ResourceSaver.save(packed, "res://packs/vanilla/models/%s.tscn" % fid)
	assert(err == OK, "save 失败：%s" % def.id)
	root.free()  # 保存后释放现场树（否则退出报资源泄漏、退出码非 0）
