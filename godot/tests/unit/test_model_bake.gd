## test_model_bake.gd — test
## 职责：票 W7-03 验收 2——vanilla 包 models/ 懒建断言（zombie 骨架 / 头 cube ArrayMesh + AABB + UV 盒式角点 / creeper 6 bone / walk 摆腿 sin 反相 / hurt 红闪 / death 倒地 / 零包不摆不闪不倒 / 缓存 1 份）
## interface: test_zombie_bones / test_head_mesh / test_creeper / test_walk_swing / test_hurt_flash / test_death_anim / test_zero_pack / test_visual_cache / test_lock_*（R1-02 姿势锁 8 例）
## 依赖: Mc.entities / world / blocks、McEntityDef、tests/unit/fixtures/plain_blocks、vanilla 包 models/ JSON（FileAccess 读，不跑导入）
## 可测性: headless GUT（godot-headless.test.js 包装）；tick 推进 = 3n 物理帧 + process_frame
## 禁止事项: 不做 Molang 断言（W9）；不碰 .import；表现层数值全经 rule 钩子注入（T3 口径）
extends GutTest

const PlainBlocks := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _MB := preload("res://mc_engine/internal/model_builder.gd")  # R1-02：load_json / apply_swing 直测

var _defs_done := false  # McEntities 无 rollback → def 只注册一次（跨用例复用）
var _rules: Dictionary = {}  # rule 钩子注入表（空 = 零包缺省 0）
var _handle: int = -1


func before_each() -> void:
	if not _defs_done:
		Mc.packs._loading_id = &"test:w7m"
		Mc.packs._begin_pack(&"test:w7m")
		_register_defs()
		Mc.packs._end_pack(&"test:w7m", true)
		Mc.packs._loading_id = &""
		_defs_done = true
	PlainBlocks.register()
	_put_column()
	_rules = {}
	if _handle < 0:
		_handle = Mc.hooks.set_hook(&"rule", _rule_hook)


func after_each() -> void:
	if _handle >= 0:
		Mc.hooks.reset(_handle)
		_handle = -1
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.entities._visual_cache.clear()
	Mc.blocks._rollback(&"test")
	Mc.items._rollback(&"test:w7m")
	Mc.world._columns.clear()
	Mc.packs.unload(&"test:w7m")


func _rule_hook(name: StringName, default: Variant) -> Variant:
	return _rules.get(name, default)


# W7-01/03 占位 PackedScene（根 Node3D + metadata geo_json / anim_json / texture，票 W7-03 契约 2）。
# 票 R3-02：vanilla models/<id>.tscn 已烘成全实体场景（根 CharacterBody3D，走实例化路径），
# 本套件专测 model_builder 懒建路径 ⇒ 占位改为内存自建薄壳（同 test_model_prewarm._placeholder 口径），
# 原料仍是 vanilla 的 geo / anim JSON 与贴图（实测：运行期 pack 的 meta 经包注册复制会丢，故用 PackedScene.pack）
func _placeholder(id: String) -> PackedScene:
	var root := Node3D.new()
	root.name = "visual"
	root.set_meta(&"geo_json", "res://packs/vanilla/models/geo/%s.json" % id)
	root.set_meta(&"anim_json", "res://packs/vanilla/models/anim/%s.json" % id)
	root.set_meta(&"texture", "res://packs/vanilla/textures/entity/%s/%s.png" % [id, id])
	var ps := PackedScene.new()
	assert_eq(ps.pack(root), OK, "占位薄壳打包 %s" % id)
	root.free()
	return ps


func _register_defs() -> void:
	for id in ["zombie", "creeper"]:
		var d := McEntityDef.new()
		d.id = StringName("test:m" + id)
		d.kind = &"mob"
		d.physics_kind = &"character"
		d.category = &"hostile"
		d.max_health = 10
		d.move_speed = 0.5
		d.follow_range = 16
		d.hitbox = Vector2(0.6, 1.9)
		d.visual = _placeholder(id)
		Mc.entities.register(d)


func _put_column() -> void:
	var cscript := preload("res://mc_engine/internal/chunk_column.gd")
	var col := cscript.new(0, 0)
	col.state = cscript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


func _mob(id: StringName) -> McEntity:
	var e := Mc.entities.spawn(id, Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null, "spawn " + String(id))
	return e


# 推进 n 个引擎 tick（每 tick 3 物理帧；末尾 process_frame 等末帧处理完）
func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame


func _first_mat(v: Node3D) -> StandardMaterial3D:
	var mi := v.find_children("*", "MeshInstance3D", true, false)
	if mi.is_empty():
		return null
	return (mi[0] as MeshInstance3D).material_override as StandardMaterial3D


# 全部 bone Node3D（递归，剔除 MeshInstance3D / AnimationPlayer / 自身）
func _bone_names(v: Node3D) -> Array:
	var out: Array = []
	for c in v.get_children():
		var child := c as Node
		if child is Node3D and not (child is MeshInstance3D):
			out.append(String(child.name))
			out.append_array(_bone_names(child as Node3D))
	return out


func _v3_close(v: Vector3, want: Vector3, tol: float) -> bool:
	return absf(v.x - want.x) <= tol and absf(v.y - want.y) <= tol and absf(v.z - want.z) <= tol


# ① zombie：根下 6 bone、body / head pivot 父相对（实测偏差记票尾：body pivot 实为 24 px 非 12 px）、
#   leftArm 在 −X（镜像规则候选 ② 锁死）
func test_zombie_bones() -> void:
	var e := _mob(&"test:mzombie")
	var v := e._visual as Node3D
	assert_ne(v, null, "visual 已建")
	assert_eq(v.name, "visual")
	var names := _bone_names(v)
	names.sort()
	assert_eq(names, ["body", "head", "leftArm", "leftLeg", "rightArm", "rightLeg"], "6 bone")
	var body := v.get_node("body") as Node3D
	var head := v.get_node("body/head") as Node3D
	assert_true(_v3_close(body.position, Vector3(0, 1.5, 0), 0.001), "body pivot 24/16（父 waist 缺失挂根）")
	assert_true(_v3_close(head.position, Vector3(0, 0, 0), 0.001), "head pivot 24 与 body 同 ⇒ 父相对 0")
	var la := v.get_node("body/leftArm") as Node3D
	assert_true(la.position.x < 0.0, "leftArm 镜像后在 Godot −X")
	assert_almost_eq(la.position.x, -5.0 / 16.0, 0.001)
	assert_true(v.get_meta(&"humanoid", false), "人形 meta（leftLeg + rightArm）")


# ② 头 cube：ArrayMesh / surface 0 = 24 顶点 + 36 索引 / 根空间 AABB / UV 面 0 四角（手算表）
func test_head_mesh() -> void:
	var e := _mob(&"test:mzombie")
	var v := e._visual as Node3D
	var head := v.get_node("body/head") as Node3D
	var mi := head.get_node("head_mesh") as MeshInstance3D
	var mesh := mi.mesh as ArrayMesh
	assert_ne(mesh, null, "头 cube 为 ArrayMesh")
	assert_eq(mesh.get_surface_count(), 1, "单 cube 一 surface")
	var arrays := mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	assert_eq(verts.size(), 24, "6 面 × 4 顶点")
	var idx: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
	assert_eq(idx.size(), 36, "6 面 × 6 索引")
	# AABB：顶点 bone 相对 pivot（head pivot = body pivot ⇒ 骨链 y = body 1.5）→ 根空间 (−0.25,1.5,−0.25)–(0.25,2,0.25)
	var body := v.get_node("body") as Node3D
	var off := head.position + body.position
	var aabb := mesh.get_aabb()
	assert_true(_v3_close(aabb.position + off, Vector3(-0.25, 1.5, -0.25), 0.002), "AABB min")
	assert_true(_v3_close(aabb.end + off, Vector3(0.25, 2.0, 0.25), 0.002), "AABB max")
	# UV 面 0 = north = 盒式 [0+8, 0+8, 8, 8]；归一化以实际贴图尺寸为准（zombie.png 实为 64×64，票尾偏差）
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	assert_eq(uvs.size(), 24, "每顶点一 UV")
	var want := [Vector2(0.125, 0.125), Vector2(0.125, 0.25), Vector2(0.25, 0.25), Vector2(0.25, 0.125)]
	for i in range(4):
		var hit := false
		for w in want:
			if (uvs[i] - w).length() < 0.0005:
				hit = true
		assert_true(hit, "UV 角点 %s ∈ 手算表" % str(uvs[i]))
	assert_almost_eq(uvs[0].y, 0.125, 0.0005, "v 轴向下（v=0 贴图顶）")


# ③ creeper：6 bone（head / body / leg0–3）、无臂、leg AABB 高 0.375（6 px）
func test_creeper() -> void:
	var e := _mob(&"test:mcreeper")
	var v := e._visual as Node3D
	var names := _bone_names(v)
	names.sort()
	assert_eq(names, ["body", "head", "leg0", "leg1", "leg2", "leg3"], "creeper 6 bone")
	assert_null(v.get_node_or_null("body/leftArm"), "无臂")
	assert_null(v.get_node_or_null("body/rightArm"), "无臂")
	var leg := v.get_node("body/leg0") as Node3D
	var mi := leg.get_node("leg0_mesh") as MeshInstance3D
	var aabb := (mi.mesh as ArrayMesh).get_aabb()
	assert_almost_eq(aabb.size.y, 0.375, 0.001, "leg 高 6 px = 0.375")
	# 票 W9-02 契约 9：四腿摆腿正则扩面（leg0–3）→ creeper 4 足纳入摆腿（humanoid meta 真，walk 时对角摆）
	assert_true(v.get_meta(&"humanoid", false), "creeper 四足纳入摆腿（W9-02 quad 正则）")


# ④ AnimationPlayer + walk 兜底；人形摆腿运行时参数化：位移驱动相位、左右反相
func test_walk_swing() -> void:
	_rules = {&"limb_swing_amp": 0.6, &"limb_swing_per_block": 6.28}
	var e := _mob(&"test:mzombie")
	var v := e._visual as Node3D
	var ap := v.get_node("AnimationPlayer") as AnimationPlayer
	assert_ne(ap, null, "AnimationPlayer 存在")
	assert_true(ap.has_animation("walk"), "walk 缺失 → 空动画兜底")
	e.play_anim(&"walk")
	assert_eq(ap.current_animation, "walk", "play_anim 转发")
	var ll := v.get_node("body/leftLeg") as Node3D
	var rl := v.get_node("body/rightLeg") as Node3D
	var changed := false
	var last := ll.rotation.x
	for i in range(10):
		e.global_position += Vector3(0.1, 0, 0)  # 每刻平移 0.1 格 → 相位累加
		await _ticks(1)
		if absf(ll.rotation.x - last) > 0.01:
			changed = true
		last = ll.rotation.x
	assert_true(changed, "leftLeg.rotation.x 按 sin 变化")
	assert_almost_eq(rl.rotation.x, -ll.rotation.x, 0.001, "rightLeg = −leftLeg")
	var la := v.get_node("body/leftArm") as Node3D
	assert_true(absf(la.rotation.x) > 0.0, "臂随摆（×0.8）")


# ⑤ hurt 红闪：albedo 乘红（r = 1、g < 1），5 tick 后复原
func test_hurt_flash() -> void:
	_rules = {&"hurt_flash_ticks": 5}
	var e := _mob(&"test:mzombie")
	var v := e._visual as Node3D
	var m := _first_mat(v)
	e.damage(1, {})
	assert_almost_eq(m.albedo_color.r, 1.0, 0.001, "红闪 r = 1")
	assert_true(m.albedo_color.g < 1.0, "红闪 g < 1")
	await _ticks(5)
	assert_almost_eq(m.albedo_color.g, 1.0, 0.001, "5 tick 后复原")


# ⑥ death：致死 → 20 tick 内不释放、rotation.z 0 → ≈90°，之后才 queue_free
func test_death_anim() -> void:
	_rules = {&"death_anim_ticks": 20}
	var e := _mob(&"test:mzombie")
	var died := [false]
	e.died.connect(func(_x: McEntity) -> void: died[0] = true)
	e.damage(999, {})
	assert_true(died[0], "died 已发（掉落 W8-03 结算点）")
	await _ticks(19)
	assert_true(is_instance_valid(e), "19 tick 内未释放")
	var rz: float = (e._visual as Node3D).rotation.z
	await _ticks(3)
	assert_false(is_instance_valid(e), "21 tick 后已释放")
	assert_true(rz > 1.2, "rotation.z 0 → ≈90°（实测 %f rad）" % rz)


# ⑦ 零包：amp = 0 不摆、hurt_flash_ticks = 0 不闪、death_anim_ticks = 0 立刻 despawn
func test_zero_pack() -> void:
	var e := _mob(&"test:mzombie")
	var v := e._visual as Node3D
	e.play_anim(&"walk")
	for i in range(10):
		e.global_position += Vector3(0.1, 0, 0)
		await _ticks(1)
	assert_almost_eq((v.get_node("body/leftLeg") as Node3D).rotation.x, 0.0, 0.0001, "零包不摆")
	var m := _first_mat(v)
	e.damage(1, {})
	assert_almost_eq(m.albedo_color.g, 1.0, 0.001, "零包不闪")
	e.damage(999, {})
	await _ticks(2)
	assert_false(is_instance_valid(e), "零包死亡立刻 despawn")


# ⑧ 缓存：同 id 两只 → _visual_cache 1 份、visual 根实例不同
func test_visual_cache() -> void:
	var e1 := _mob(&"test:mzombie")
	var e2 := _mob(&"test:mzombie")
	assert_eq(Mc.entities._visual_cache.size(), 1, "模板 1 份")
	assert_ne(e1._visual.get_instance_id(), e2._visual.get_instance_id(), "实例不同")
	var e3 := _mob(&"test:mcreeper")
	assert_eq(Mc.entities._visual_cache.size(), 2, "不同 id 各 1 份")
	assert_ne(e3._visual.get_instance_id(), e1._visual.get_instance_id())


# ==== R1-02 姿势比对锁（契约 5/6）====
# 红绿对照：设 BAKE_LEGACY_DIR=<旧产物目录> 重跑 → 旧 JSON 无轨道 ⇒ 姿势锁必红 ≥ 3 例（票尾记录）；
# 缺省读新产物（packs/vanilla/models/anim/*.json）⇒ 全绿。手抄原值表 docs/mc-base/facts/molang-census.md §5。
# 四元数比较用 dot（q 与 −q 同旋转）：1 − |dot| ≤ 1e-3（票容差 1e-3）。

func _anim_json(id: String) -> Dictionary:
	var p := "res://packs/vanilla/models/anim/%s.json" % id
	var legacy := OS.get_environment("BAKE_LEGACY_DIR")
	if legacy != "":
		p = legacy + "/" + id + ".json"
	return _MB.load_json(p)


# play + seek 到帧时刻并取 bone 四元数（对照采样 JSON 值）
func _pose_at(e: McEntity, anim: String, t: float, bone_path: String) -> Quaternion:
	var ap := (e._visual as Node3D).get_node("AnimationPlayer") as AnimationPlayer
	assert_true(ap.has_animation(anim), "has_animation " + anim)
	ap.play(anim)
	ap.seek(t, true, true)
	var b := (e._visual as Node3D).get_node(bone_path) as Node3D
	return b.quaternion


func _deg_q(deg: Array) -> Quaternion:
	return Quaternion.from_euler(Vector3(deg_to_rad(float(deg[0])), deg_to_rad(float(deg[1])), deg_to_rad(float(deg[2]))))


func _q_lock(q: Quaternion, want: Quaternion) -> bool:
	return 1.0 - absf(q.dot(want)) <= 0.001


func _rot_frames(anim_json: Dictionary, anim: String, bone: String) -> Array:
	var tracks: Dictionary = anim_json.get("animations", {}).get(anim, {}).get("tracks", {})
	var data: Dictionary = tracks.get(bone, {})
	var r: Variant = data.get("rot", [])
	return r if r is Array else []


# ① 僵尸 attack_bare_hand 双臂前伸：bedrock 原值 rot.x ≈ −90°（±2°，t=0）
func test_lock_zombie_attack_arms_json() -> void:
	var j := _anim_json("zombie")
	var la := _rot_frames(j, "attack_bare_hand", "leftarm")
	var ra := _rot_frames(j, "attack_bare_hand", "rightarm")
	assert_gt(la.size(), 0, "leftarm rot 轨道已烘（旧产物空 ⇒ 红例）")
	assert_gt(ra.size(), 0, "rightarm rot 轨道已烘")
	assert_almost_eq(float(la[0][0]), -90.0, 2.0, "leftarm t=0 rot.x ≈ −90°（bedrock 原值）")
	assert_almost_eq(float(ra[0][0]), -90.0, 2.0, "rightarm t=0 rot.x ≈ −90°")


# ② 机械锁：AnimationPlayer t=0 的 leftarm 四元数 = 采样 JSON rot[0]（1e-3）
func test_lock_zombie_attack_pose_t0() -> void:
	var j := _anim_json("zombie")
	var la := _rot_frames(j, "attack_bare_hand", "leftarm")
	assert_gt(la.size(), 0, "leftarm 轨道非空")
	var e := _mob(&"test:mzombie")
	var q := _pose_at(e, "attack_bare_hand", 0.0, "body/leftArm")
	assert_true(_q_lock(q, _deg_q(la[0])), "t=0 姿势 = 采样 JSON（1e-3）")


# ③ 机械锁：t=0.25（帧 5）四元数 = 采样 JSON rot[5]（1e-3）
func test_lock_zombie_attack_pose_t025() -> void:
	var j := _anim_json("zombie")
	var la := _rot_frames(j, "attack_bare_hand", "leftarm")
	assert_gt(la.size(), 6, "leftarm 至少 7 帧（旧产物空 ⇒ 红例）")
	var e := _mob(&"test:mzombie")
	var q := _pose_at(e, "attack_bare_hand", 0.25, "body/leftArm")
	assert_true(_q_lock(q, _deg_q(la[5])), "t=0.25 姿势 = 采样 JSON 帧 5（1e-3）")


# ④ 机械锁：swimming t=0.25 leftarm = 采样 JSON 帧 5（1e-3）+ bedrock 前伸角度（|rot.x| > 80°）
func test_lock_zombie_swimming_pose() -> void:
	var j := _anim_json("zombie")
	var la := _rot_frames(j, "swimming", "leftarm")
	assert_gt(la.size(), 6, "swimming leftarm 轨道已烘")
	var e := _mob(&"test:mzombie")
	var q := _pose_at(e, "swimming", 0.25, "body/leftArm")
	assert_true(_q_lock(q, _deg_q(la[5])), "swimming t=0.25 姿势 = 采样 JSON（1e-3）")
	assert_true(absf(float(la[5][0])) > 80.0, "swimming 左臂前伸 |rot.x| > 80°（bedrock 口径）")


# ⑤ 苦力怕 swelling：body scale = (1.4, 1.1, 1.4)（census §5 公式值 swell_amount=1；票面 1.5 为估值，记出入）
#   + 机械锁 t=0 活体 scale = 采样 JSON（1e-3）
func test_lock_creeper_swelling_scale() -> void:
	var j := _anim_json("creeper")
	var tracks: Dictionary = j.get("animations", {}).get("swelling", {}).get("tracks", {})
	var s: Variant = tracks.get("body", {}).get("scale", [])
	assert_gt((s as Array).size(), 0, "swelling body scale 轨道已烘（旧产物空 ⇒ 红例）")
	assert_almost_eq(float(s[0][0]), 1.4, 0.01, "scale.x = swelling_scale1 公式值 1.4")
	assert_almost_eq(float(s[0][1]), 1.1, 0.01, "scale.y = swelling_scale2 公式值 1.1")
	var e := _mob(&"test:mcreeper")
	var ap := (e._visual as Node3D).get_node("AnimationPlayer") as AnimationPlayer
	ap.play("swelling")
	ap.seek(0.0, true, true)
	var body := (e._visual as Node3D).get_node("body") as Node3D
	assert_almost_eq(body.scale.x, 1.4, 0.001, "活体 body.scale.x = 采样值")
	assert_almost_eq(body.scale.y, 1.1, 0.001, "活体 body.scale.y = 采样值")


# ⑥ 苦力怕 legs：leg0 = −leg1、leg2 = −leg3（rot.x 反相，bedrock leg_rot 符号结构）+ 机械锁 t=0
func test_lock_creeper_legs_antisym() -> void:
	var j := _anim_json("creeper")
	var tracks: Dictionary = j.get("animations", {}).get("legs", {}).get("tracks", {})
	assert_gt((tracks.get("leg0", {}).get("rot", []) as Array).size(), 0, "legs leg0 轨道已烘（旧产物空 ⇒ 红例）")
	for pair in [["leg0", "leg1"], ["leg2", "leg3"]]:
		var a: Array = tracks.get(pair[0], {}).get("rot", [])
		var b: Array = tracks.get(pair[1], {}).get("rot", [])
		assert_gt(a.size(), 0, pair[0] + " 非空")
		for i in range(mini(a.size(), b.size())):
			for c in range(3):
				assert_almost_eq(float(a[i][c]) + float(b[i][c]), 0.0, 0.001,
					"%s.%d[%d] = −%s（左右反相）" % [pair[0], i, c, pair[1]])
	var e := _mob(&"test:mcreeper")
	var ap := (e._visual as Node3D).get_node("AnimationPlayer") as AnimationPlayer
	ap.play("legs")
	ap.seek(0.0, true, true)
	var leg0 := (e._visual as Node3D).get_node("body/leg0") as Node3D
	var leg1 := (e._visual as Node3D).get_node("body/leg1") as Node3D
	assert_almost_eq(leg0.rotation.x + leg1.rotation.x, 0.0, 0.001, "活体 leg0+leg1 反相")


# ⑦ 人形 sneaking.v1.0：leftarm 72°（bedrock 原值，player.json 前缀 humanoid）
# 票 G-03：player 模型为无运行期消费者的死数据，已从 vanilla 包移除（tests/* 不进导出包）；
# 全部现存产物中仅 player.json 含 sneaking.v1.0 轨道 ⇒ 被测数据移作测试夹具 fixtures/player_anim.json
#（= 提交 1ffdaafe 时 packs/vanilla/models/anim/player.json 的原样，仅此用例读；重取：
#   git show 1ffdaafe:godot/packs/vanilla/models/anim/player.json > godot/tests/unit/fixtures/player_anim.json）
func test_lock_humanoid_sneaking_arms() -> void:
	var j := _MB.load_json("res://tests/unit/fixtures/player_anim.json")
	assert_false(j.is_empty(), "夹具 player_anim.json 可读")
	var la := _rot_frames(j, "sneaking.v1.0", "leftarm")
	assert_gt(la.size(), 0, "sneaking.v1.0 leftarm 轨道已烘（旧产物空 ⇒ 红例）")
	assert_almost_eq(float(la[0][0]), 72.0, 2.0, "leftarm 72°（bedrock 原值）")


# ⑧ 契约 4 门禁直测：walk 有真实轨道 ⇒ apply_swing 不写；空 walk（兜底）⇒ 写（无动画回退保留）
func test_lock_apply_swing_gate() -> void:
	# 8a：构造 walk 带轨道的根 → apply_swing 不生效
	var root := Node3D.new()
	var leg := Node3D.new()
	leg.name = "leftLeg"
	root.add_child(leg)
	var ap := AnimationPlayer.new()
	ap.name = "AnimationPlayer"
	var lib := AnimationLibrary.new()
	var walk := Animation.new()
	var ti := walk.add_track(Animation.TYPE_ROTATION_3D)
	walk.track_set_path(ti, NodePath("leftLeg"))
	walk.rotation_track_insert_key(ti, 0.0, Quaternion.IDENTITY)
	lib.add_animation("walk", walk)
	ap.add_animation_library("", lib)
	root.add_child(ap)
	add_child_autofree(root)
	_MB.apply_swing(root, 1.5707, 0.6)
	assert_almost_eq(leg.rotation.x, 0.0, 0.0001, "walk 有轨道 ⇒ apply_swing 不启用（契约 4）")
	# 8b：空 walk 兜底 → 仍写（W7-03 行为不变）
	ap.remove_animation_library("")
	var lib2 := AnimationLibrary.new()
	lib2.add_animation("walk", Animation.new())
	ap.add_animation_library("", lib2)
	_MB.apply_swing(root, 1.5707, 0.6)
	assert_almost_eq(leg.rotation.x, sin(1.5707) * 0.6, 0.0001, "walk 空 ⇒ 摆腿兜底仍生效")
	# 8c：zombie 现产物 walk = 空动画兜底（bedrock walk = tcos0 运行时变量，偏差记票尾）
	var e := _mob(&"test:mzombie")
	var zap := (e._visual as Node3D).get_node("AnimationPlayer") as AnimationPlayer
	assert_eq(zap.get_animation("walk").get_track_count(), 0, "zombie walk 兜底为空动画")
