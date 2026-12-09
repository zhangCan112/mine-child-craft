## test_model_prewarm.gd — test
## 职责: 票 G-03 验收 5——进场期实体模型预热（Mc.entities 自驱）：① 世界开始后推进若干物理帧，所有带模型的已登记实体 id 都进视觉缓存（无模型 def 不在）；② 预热后首次 spawn 不再建模（缓存模板对象前后同一实例）；③ 每物理帧最多建一个模型，N 帧建完 N 个（零包世界 + 内存占位 def，避开刷怪同帧懒建）；④ 零包世界 / 非占位场景 def 不报错、零预热
## interface: test_prewarm_fills_cache / test_first_spawn_hits_cache / test_one_model_per_frame / test_zero_pack_no_model
## 依赖: Mc 门面、vanilla 包（entities/*.tres + models/）、tests/unit/fixtures/{plain_blocks,goal_fixture}.gd、packs/vanilla/gen/*、tests/unit/helpers/world_reset.gd；白盒 Mc.entities._visual_cache / _prewarm_model_ids / _prewarm_armed / _prewarm_queue
## 可测性: headless GUT（godot-headless.test.js 包装）；预热只由引擎自身的 _physics_process 驱动，用例只推进帧
## 禁止事项: 不改引擎行为（不手工调 _prewarm_step）；不删断言凑绿；不跑两个 Godot 实例
extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const RADIUS: int = 2
# 等预热完成的帧数余量（名单数之外再给的物理帧）
const MARGIN_FRAMES: int = 8
# ③ 步调用例的占位模型 def 数
const PACED_N: int = 3
# vanilla 必有的占位模型实体（test_model_bake 同款 zombie）
const KNOWN_MODEL_ID: StringName = &"minecraft:zombie"


func before_each() -> void:
	_WorldReset.reset_all(self)


func after_each() -> void:
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()


# vanilla 包世界（perf_probe 同口径：不起夹具方块表）。vanilla manifest 无 data.entities（R1-04 ⑧），实体 def
# 不随包登记 → 照 goal_fixture 口径经登记窗口直登 entities/*.tres 全部（owner test:goal_fixture，world_reset 会摘）
func _start_vanilla_world() -> void:
	var ok_pack := Mc.packs.load("res://packs/vanilla")
	assert_true(ok_pack or Mc.packs.has(&"vanilla"), "vanilla 载入")
	var paths: Array[String] = []
	var dir := DirAccess.open("res://packs/vanilla/entities")
	assert_ne(dir, null, "entities 目录")
	if dir == null:
		return
	for f in dir.get_files():
		if f.ends_with(".tres"):
			paths.append("res://packs/vanilla/entities/" + f)
	paths.sort()
	FX.register_paths(paths)
	assert_gt(paths.size(), 0, "vanilla 实体 def 文件")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 返回")


func _cached(id: StringName) -> bool:
	var tpl := Mc.entities._visual_cache.get(id) as Node3D
	return tpl != null and is_instance_valid(tpl)


# 推进物理帧直到名单内模型全部入缓存（上限 = 名单数 + 余量）；回 false = 超限仍未齐
func _wait_prewarm(ids: Array) -> bool:
	for i in range(ids.size() + MARGIN_FRAMES):
		var all := true
		for id_v in ids:
			if not _cached(id_v):
				all = false
				break
		if all:
			return true
		await get_tree().physics_frame
	return false


func _free_templates() -> void:
	for id_v in Mc.entities._visual_cache.keys():
		var tpl := Mc.entities._visual_cache[id_v] as Node3D
		if tpl != null and is_instance_valid(tpl):
			tpl.free()
	Mc.entities._visual_cache.clear()


# ① 世界开始后：带模型的已登记实体全部进缓存，模板有效；无模型内置 def 不在
func test_prewarm_fills_cache() -> void:
	await _start_vanilla_world()
	var ids: Array = Mc.entities._prewarm_model_ids()
	assert_gt(ids.size(), 0, "vanilla 应有带模型的 def")
	assert_true(ids.has(KNOWN_MODEL_ID), "zombie 在预热名单")
	var done := await _wait_prewarm(ids)
	assert_true(done, "名单内模型在 %d 帧内全部入缓存" % (ids.size() + MARGIN_FRAMES))
	for id_v in ids:
		assert_true(_cached(id_v), "%s 模板有效" % id_v)
	assert_eq(Mc.entities._visual_cache.size(), ids.size(), "缓存条目数 = 名单数（不多建）")
	assert_false(Mc.entities._visual_cache.has(&"mc:item"), "mc:item 无模型，不入缓存")
	# 名单按 id 排序（确定性）
	var as_str: Array = []
	for id_v in ids:
		as_str.append(String(id_v))
	var sorted_ids: Array = as_str.duplicate()
	sorted_ids.sort()
	assert_eq(as_str, sorted_ids, "名单有序")


# ② 预热后首次 spawn：visual 已建，且缓存里的模板是同一实例（未重新建模）
func test_first_spawn_hits_cache() -> void:
	await _start_vanilla_world()
	var ids: Array = Mc.entities._prewarm_model_ids()
	var done := await _wait_prewarm(ids)
	assert_true(done, "预热完成前置")
	assert_true(Mc.entities._visual_cache.has(KNOWN_MODEL_ID), "zombie 模板已预热")
	var before = Mc.entities._visual_cache[KNOWN_MODEL_ID]
	var pos: Vector3 = Mc.world.spawn_point + Vector3(0.5, 0.1, 0.5)
	var e := Mc.entities.spawn(KNOWN_MODEL_ID, pos)
	assert_ne(e, null, "spawn zombie")
	if e == null:
		return
	var v := e._visual as Node3D
	assert_ne(v, null, "visual 已建")
	assert_true(Mc.entities._visual_cache[KNOWN_MODEL_ID] == before, "模板同一实例 = 未重新建模")
	assert_ne(v, before, "实体 visual 是模板的副本而非模板本身")
	assert_eq(Mc.entities._visual_cache.size(), ids.size(), "spawn 不新增缓存条目")


# ③ 每物理帧最多建一个；完成所需帧数 = 名单数。在零包世界（无刷怪干扰）放 PACED_N 个占位模型 def
#   （内存 PackedScene，根 Node3D 带 metadata geo_json / anim_json / texture，与 vanilla 占位 tscn 同式），
#   start_world 后清缓存重新待命，逐帧采样缓存条目数。vanilla 世界不作此测：刷怪引擎会在同帧懒建刷出的实体
func test_one_model_per_frame() -> void:
	_start_zero_pack_world()
	for i in range(PACED_N):
		var d := McEntityDef.new()
		d.id = StringName("test:prewarm_paced_%d" % i)
		d.kind = &"mob"
		d.physics_kind = &"character"
		d.category = &"misc"
		d.hitbox = Vector2(0.6, 1.9)
		d.visual = _placeholder()
		# 经 goal_fixture 的登记窗口（owner test:goal_fixture）：world_reset 会摘除，不漏给 ④ 与后续套件
		var prev: StringName = Mc.entities._loading_id
		Mc.entities._loading_id = FX.DEF_OWNER
		Mc.entities.register(d)
		Mc.entities._loading_id = prev
	var want: int = Mc.entities._prewarm_model_ids().size()
	assert_eq(want, PACED_N, "名单数 = 占位模型 def 数")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 返回")
	var done := await _wait_prewarm(Mc.entities._prewarm_model_ids())
	assert_true(done, "首轮预热完成前置")
	_free_templates()
	Mc.entities._prewarm_armed = true
	var sizes: Array[int] = [0]
	for i in range(want + 2):
		await get_tree().physics_frame
		sizes.append(Mc.entities._visual_cache.size())
	assert_true(sizes[2] >= 1, "待命后开始建")
	for i in range(1, sizes.size()):
		assert_true(sizes[i] - sizes[i - 1] <= 1, "第 %d 帧增量 ≤ 1（实得 %d → %d）" % [i, sizes[i - 1], sizes[i]])
	assert_eq(sizes[want + 1], want, "%d 帧内建完 %d 个" % [want + 1, want])
	assert_eq(sizes[sizes.size() - 1], want, "建完后不再变动")
	assert_true(Mc.entities._prewarm_queue.is_empty(), "名单已清空")


# 占位模型场景（vanilla cow 的 geo / anim / 贴图；同 packs/vanilla/models/cow.tscn 的 metadata 写法）
func _placeholder() -> PackedScene:
	var root := Node3D.new()
	root.set_meta(&"geo_json", "res://packs/vanilla/models/geo/cow.json")
	root.set_meta(&"anim_json", "res://packs/vanilla/models/anim/cow.json")
	root.set_meta(&"texture", "res://packs/vanilla/textures/entity/cow/cow.png")
	var ps := PackedScene.new()
	assert_eq(ps.pack(root), OK, "占位场景打包")
	root.free()
	return ps


# 零包平地世界（plain_blocks + vanilla 地形生成器；test_world_env 同口径）
func _start_zero_pack_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()


# ④ 零包（不载 vanilla）：非占位场景 def → start_world 正常返回、零预热、缓存为空；该实体仍按原口径实例化
func test_zero_pack_no_model() -> void:
	_start_zero_pack_world()
	# 非占位场景 def（真 .tscn 口径：原样实例化，不进预热名单）
	var root := Node3D.new()
	var ps := PackedScene.new()
	assert_eq(ps.pack(root), OK, "夹具场景打包")
	root.free()
	var plain := McEntityDef.new()
	plain.id = &"test:prewarm_plain_scene"
	plain.kind = &"mob"
	plain.physics_kind = &"character"
	plain.category = &"misc"
	plain.hitbox = Vector2(0.6, 1.9)
	plain.visual = ps
	Mc.entities.register(plain)
	assert_false(Mc.packs.has(&"vanilla"), "前置：vanilla 未载")
	assert_eq(Mc.entities._prewarm_model_ids().size(), 0, "无占位模型 def 不在预热名单")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 返回")
	for i in range(4):
		await get_tree().physics_frame
	assert_true(Mc.entities._prewarm_queue.is_empty(), "零预热任务")
	assert_eq(Mc.entities._visual_cache.size(), 0, "缓存为空")
	# 非占位场景实体仍按原口径实例化
	var e := Mc.entities.spawn(plain.id, Mc.world.spawn_point + Vector3(0.5, 0.1, 0.5))
	assert_ne(e, null, "spawn 非占位场景实体")
	if e != null:
		assert_ne(e._visual as Node3D, null, "visual 原样实例化")
	assert_eq(Mc.entities._visual_cache.size(), 0, "非占位场景不写缓存")
