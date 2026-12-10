## test_entity_scenes.gd — test
## 职责：R3-02 C1 用例——mob def 的 models/<id>.tscn 已烘成全实体场景（根 CharacterBody3D 挂 mc_entity.gd +
##   Collision（def.hitbox 胶囊）+ Visual（模型树 + 原料 metadata））；spawn 走场景实例化；item / xp_orb 仍代码建
## interface: test_*（GUT）
## 依赖: Mc 门面、packs/vanilla、internal/{model_builder, chunk_column}、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；白盒读 Mc.entities._defs
## 禁止事项: 不 load packs/trial；不动 44 个烘好的场景文件；不用墙钟
extends GutTest

const Builder := preload("res://mc_engine/internal/model_builder.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


func after_each() -> void:
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._end()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")


func _mob_defs() -> Array:
	var out: Array = []
	for def_v: Variant in Mc.entities._defs.values():
		var def: McEntityDef = def_v
		# 只取 vanilla（minecraft: 命名空间）；其他套件残留的 test: 夹具 def 不在本票范围
		if def.kind == &"mob" and def.visual != null and String(def.id).begins_with("minecraft:"):
			out.append(def)
	return out


# ① 全部 mob def 的 visual 是全实体场景（根类型 = 判别键）
func test_all_mob_defs_are_full_scenes() -> void:
	var mobs := _mob_defs()
	assert_true(mobs.size() >= 40, "vanilla mob def ≥ 40（实测 44 含 slime 分型），实际 %d" % mobs.size())
	for def_v: Variant in mobs:
		var def: McEntityDef = def_v
		var root_type: StringName = (def.visual as PackedScene).get_state().get_node_type(0)
		assert_eq(root_type, &"CharacterBody3D", "%s visual 根类型" % def.id)


# ② 场景子节点：Collision（def.hitbox 胶囊）+ Visual（模型树 + 原料 metadata）；抽 3 类代表
func test_scene_children_and_shape() -> void:
	for fid in ["zombie", "cow", "chicken"]:
		var scene: PackedScene = load("res://packs/vanilla/models/%s.tscn" % fid)
		var root := scene.instantiate() as McEntity
		assert_not_null(root, "%s 根为 McEntity" % fid)
		var col := root.get_node_or_null(^"Collision") as CollisionShape3D
		assert_not_null(col, "%s 有 Collision" % fid)
		var cap := col.shape as CapsuleShape3D
		assert_not_null(cap, "%s 形状为胶囊" % fid)
		var visual := root.get_node_or_null(^"Visual") as Node3D
		assert_not_null(visual, "%s 有 Visual" % fid)
		assert_true(visual.get_child_count() > 0, "%s Visual 非空" % fid)
		assert_true(visual.has_meta(&"geo_json"), "%s Visual 带原料 metadata" % fid)
		var def: McEntityDef = Mc.entities._defs[StringName("minecraft:" + fid)]
		assert_almost_eq(cap.radius, def.hitbox.x / 2, 0.001, "%s 胶囊半径 == hitbox.x/2" % fid)
		assert_almost_eq(col.position.y, maxf(def.hitbox.y, 0.1) / 2, 0.001, "%s 形状 y == h/2" % fid)
		root.free()


# ③ Visual 子树 == 运行时现建（同 model_builder.build 产物：一级子节点逐名相同）
func test_scene_visual_matches_runtime_build() -> void:
	var def: McEntityDef = Mc.entities._defs[&"minecraft:zombie"]
	var scene: PackedScene = def.visual
	var visual := (scene.instantiate() as Node).get_node(^"Visual")
	var geo := Builder.load_json(String(visual.get_meta(&"geo_json")))
	var an := Builder.load_json(String(visual.get_meta(&"anim_json")))
	var tex := load(String(visual.get_meta(&"texture"))) as Texture2D
	var runtime := Builder.build(def.id, geo, an, tex)
	assert_eq(visual.get_child_count(), runtime.get_child_count(), "zombie Visual 一级子节点数一致")
	for i in range(visual.get_child_count()):
		assert_eq((visual.get_child(i) as Node).name, (runtime.get_child(i) as Node).name,
			"子节点 %d 名一致" % i)
	runtime.free()


# ④ spawn 走场景实例化：_visual == Visual、形状随实例、goal 仍接（def.goals → selector）
func test_spawn_uses_scene_instance() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4, 0, 4))
	assert_not_null(e, "spawn zombie")
	if e == null:
		return
	var visual := e.get_node_or_null(^"Visual") as Node3D
	assert_not_null(visual, "实体有 Visual 子节点")
	assert_eq(e._visual, visual, "_visual 指向场景 Visual")
	assert_almost_eq((e._find_shape().shape as CapsuleShape3D).radius, 0.3, 0.001, "形状半径 == hitbox.x/2")
	assert_gt(e._selector.size(), 0, "goal 已接（selector 非空）")
	assert_not_null(visual.get_node_or_null(^"AnimationPlayer"), "动画播放器随场景烘入（Visual 下）")


# ⑤ item / xp_orb 不走场景（占位方块代码路径不变）
func test_item_orb_still_code_built() -> void:
	var it := Mc.entities.spawn(&"mc:item", Vector3(4, 0, 4), {"stack": {"item_id": &"minecraft:dirt", "count": 1}})
	assert_not_null(it, "spawn item")
	assert_null(it.get_node_or_null(^"Visual"), "item 无 Visual 子节点（占位方块）")
	assert_eq(it._visual.get_class(), "MeshInstance3D", "item visual = 占位 MeshInstance3D")


# ⑥ 契约（R3-02 回归教训）：包侧按名字取 mob 的 visual 根——全实体场景里它恒为直接子节点 "Visual"。
#   回归背景：R3-02 把薄壳 visual 改名 Visual 后，puff.gd（河豚膨膨）与 vanilla_pack.gd（幼年北极熊缩小）
#   仍按旧名 "visual" 查找 → 静默取到 null，两处表现层失效。
#   **本例不替代行为用例**：它只锁引擎节点名（名字契约）。包侧「按名能取到并生效」由 ⑦（确定性重放）
#   与 test_passive_aquatic::test_pufferfish_puff（真跑 puff goal）证明——引擎节点名对了、包代码查错名，本例仍绿。
func test_pack_finds_visual_root_by_name() -> void:
	var checked := 0
	for def_v: Variant in Mc.entities._defs.values():
		var def: McEntityDef = def_v
		if def == null or def.kind != &"mob" or def.visual == null:
			continue
		if not String(def.id).begins_with("minecraft:"):
			continue
		var e := Mc.entities.spawn(def.id, Vector3(4, 0, 4))
		if e == null:
			continue
		var vis := e.get_node_or_null(^"Visual") as Node3D
		assert_not_null(vis, "%s：包侧按 ^\"Visual\" 应取到 visual 根" % def.id)
		assert_eq(vis, e._visual, "%s：按名取到的根 == 引擎 _visual" % def.id)
		assert_null(e.get_node_or_null(^"visual"), "%s：旧名 \"visual\" 不应存在（防再改回）" % def.id)
		e.despawn(false)
		checked += 1
	assert_true(checked >= 40, "应遍历 ≥ 40 个 vanilla mob（实际 %d）" % checked)


# ⑦ 包侧「按名取 visual 并生效」的端到端证据：对同一只北极熊重放 entity_spawned 多次（每次换 rng 种子），
#   必出现幼年与成年两种结果；断言「幼年 ⇒ visual 根 0.5」「成年 ⇒ 留 1」的因果在包侧 handler 里成立。
#   修复前 find_child("visual") 取 null ⇒ 幼年次 scale 留 1 ⇒ 必红（已在修复前代码上实证）。
#   不碰包私有成员：只经公开的 Mc.events.emit 重放；rng 经公开的 e.rng.seed 换种子。
func test_polar_bear_baby_scales_visual() -> void:
	var e := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4, 0, 4))
	assert_not_null(e, "spawn polar_bear")
	if e == null:
		return
	var vis := e.get_node_or_null(^"Visual") as Node3D
	assert_not_null(vis, "polar_bear 有 Visual")
	var saw_baby := false
	var saw_adult := false
	for s in range(1, 65):
		e.data.erase("baby")
		vis.scale = Vector3.ONE
		e.rng.seed = s
		Mc.events.emit(&"entity_spawned", [e])
		var baby := bool(e.data.get("baby", false))
		if baby:
			saw_baby = true
			assert_almost_eq(vis.scale.x, 0.5, 0.001,
				"幼年（seed %d）→ 包侧把 visual 根缩到 0.5（修复前取 null → 留 1 → 红）" % s)
		else:
			saw_adult = true
			assert_almost_eq(vis.scale.x, 1.0, 0.001, "成年（seed %d）→ visual 根留 1" % s)
	assert_true(saw_baby and saw_adult, "64 次重放应同时覆盖幼年与成年（baby=%s adult=%s）" % [saw_baby, saw_adult])
