extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const RADIUS: int = 2

const MARGIN_FRAMES: int = 8

const PACED_N: int = 3

func before_each() -> void:
	_WorldReset.reset_all(self)

func after_each() -> void:
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()

func _register_placeholder(id: StringName) -> void:
	var d := McEntityDef.new()
	d.id = id
	d.kind = &"mob"
	d.physics_kind = &"character"
	d.category = &"misc"
	d.hitbox = Vector2(0.6, 1.9)
	d.visual = _placeholder()
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = FX.DEF_OWNER
	Mc.entities.register(d)
	Mc.entities._loading_id = prev

func _start_zero_pack_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func _cached(id: StringName) -> bool:
	var tpl := Mc.entities._visual_cache.get(id) as Node3D
	return tpl != null and is_instance_valid(tpl)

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

func test_prewarm_fills_cache() -> void:
	_start_zero_pack_world()
	for i in range(PACED_N):
		_register_placeholder(StringName("test:prewarm_paced_%d" % i))
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 返回")
	var ids: Array = Mc.entities._prewarm_model_ids()
	assert_eq(ids.size(), PACED_N, "vanilla 无占位 def（全场景化）→ 名单 = 内存占位 def 数")
	assert_true(ids.has(&"test:prewarm_paced_0"), "占位 def 在预热名单")
	var done := await _wait_prewarm(ids)
	assert_true(done, "名单内模型在 %d 帧内全部入缓存" % (ids.size() + MARGIN_FRAMES))
	for id_v in ids:
		assert_true(_cached(id_v), "%s 模板有效" % id_v)
	assert_eq(Mc.entities._visual_cache.size(), ids.size(), "缓存条目数 = 名单数（不多建）")
	assert_false(Mc.entities._visual_cache.has(&"mc:item"), "mc:item 无模型，不入缓存")
	var as_str: Array = []
	for id_v in ids:
		as_str.append(String(id_v))
	var sorted_ids: Array = as_str.duplicate()
	sorted_ids.sort()
	assert_eq(as_str, sorted_ids, "名单有序")

func test_first_spawn_hits_cache() -> void:
	_start_zero_pack_world()
	_register_placeholder(&"test:prewarm_paced_0")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 返回")
	var ids: Array = Mc.entities._prewarm_model_ids()
	var done := await _wait_prewarm(ids)
	assert_true(done, "预热完成前置")
	assert_true(Mc.entities._visual_cache.has(&"test:prewarm_paced_0"), "占位 def 模板已预热")
	var before = Mc.entities._visual_cache[&"test:prewarm_paced_0"]
	var pos: Vector3 = Mc.world.spawn_point + Vector3(0.5, 0.1, 0.5)
	var e := Mc.entities.spawn(&"test:prewarm_paced_0", pos)
	assert_ne(e, null, "spawn 占位 def 实体")
	if e == null:
		return
	var v := e._visual as Node3D
	assert_ne(v, null, "visual 已建")
	assert_true(Mc.entities._visual_cache[&"test:prewarm_paced_0"] == before, "模板同一实例 = 未重新建模")
	assert_ne(v, before, "实体 visual 是模板的副本而非模板本身")
	assert_eq(Mc.entities._visual_cache.size(), ids.size(), "spawn 不新增缓存条目")

func test_one_model_per_frame() -> void:
	_start_zero_pack_world()
	for i in range(PACED_N):
		_register_placeholder(StringName("test:prewarm_paced_%d" % i))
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

func _placeholder() -> PackedScene:
	var root := Node3D.new()
	root.set_meta(&"geo_json", "res://packs/vanilla/models/geo/cow.json")
	root.set_meta(&"anim_json", "res://packs/vanilla/models/anim/cow.json")
	root.set_meta(&"texture", "res://packs/vanilla/textures/entity/cow/cow.png")
	var ps := PackedScene.new()
	assert_eq(ps.pack(root), OK, "占位场景打包")
	root.free()
	return ps

func test_zero_pack_no_model() -> void:
	_start_zero_pack_world()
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
	var e := Mc.entities.spawn(plain.id, Mc.world.spawn_point + Vector3(0.5, 0.1, 0.5))
	assert_ne(e, null, "spawn 非占位场景实体")
	if e != null:
		assert_ne(e._visual as Node3D, null, "visual 原样实例化")
	assert_eq(Mc.entities._visual_cache.size(), 0, "非占位场景不写缓存")
