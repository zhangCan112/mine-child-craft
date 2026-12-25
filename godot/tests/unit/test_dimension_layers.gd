extends GutTest

const _Portal := preload("res://mc_engine/internal/portal_engine.gd")
const _Piston := preload("res://mc_engine/internal/piston_engine.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const SEED: int = 11
const SLOT: int = 5

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包")
	Mc.game._current_slot = SLOT

func after_each() -> void:
	Mc.game._current_slot = -1
	_WorldReset.reset_all(self, true)

func _fast() -> void:
	Mc.world._rollback(&"vanilla")

func _empty_chunk(cx: int, cz: int) -> void:
	var col = Mc.world._gen_chunk(cx, cz)
	assert_not_null(col, "空列 %s,%s 已生成" % [cx, cz])

func _commit(c: Vector2i) -> void:
	var col = Mc.world._column_at(c)
	if col != null and col.state < _Column._GENERATED:
		col.state = _Column._GENERATED

func _floor(y: int) -> void:
	for x in range(16):
		for z in range(16):
			Mc.world.edit(Vector3i(x, y, z), Mc.blocks.state(&"minecraft:stone"), &"generation")

func _items() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == &"mc:item":
			out.append(e)
	return out

func _stack_of(e: McEntity) -> String:
	var st_v: Variant = e.data.get("stack")
	if st_v is Dictionary:
		return String((st_v as Dictionary).get("item_id", ""))
	return ""

func _chest(pos: Vector3i) -> McInventory:
	Mc.world.edit(pos, Mc.blocks.state(&"minecraft:chest"))
	return Mc.world.get_container(pos)

func test_layer_profile_follows_active_layer() -> void:
	_fast()
	Mc.world._begin(SEED)
	assert_eq(Mc.world._layer_profile(), "overworld", "根层跟随 worldgen_profile")
	var h := FX.push_rules({"worldgen_profile": "plains"})
	assert_eq(Mc.world._layer_profile(), "plains", "根层可被 rule 钩子覆写")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	assert_eq(Mc.world._layer_profile(), "nether", "下界取 layer_defs.nether.profile")
	assert_true(Mc.world.switch_layer(&"the_end"), "切末地")
	assert_eq(Mc.world._layer_profile(), "the_end", "末地取 layer_defs.the_end.profile")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	assert_eq(Mc.world._layer_profile(), "plains", "切回后仍跟随 worldgen_profile")
	Mc.hooks.reset(h)
	var zero := func(_n: StringName, d: Variant) -> Variant:
		return d
	var zh := Mc.hooks.set_hook(&"rule", zero, -1)
	assert_eq(_LayerDefs.has_sky(&"nether"), true, "零包无 layer_defs → 恒有天空")
	assert_eq(_LayerDefs.ambient(&"nether"), 0.0, "零包 ambient 0")
	assert_eq(_LayerDefs.profile(&"nether"), "", "零包 profile 回落 worldgen_profile 缺省")
	assert_null(_LayerDefs.sky_color(&"nether"), "零包无天色")
	assert_null(_LayerDefs.fixed_sky(&"nether"), "零包无固定天光")
	Mc.hooks.reset(zh)

func test_layer_profile_selects_layer_generators() -> void:
	_fast()
	Mc.world._begin(SEED)
	var gen: McGenerator = preload("res://tests/unit/fixtures/recording_generator.gd").new()
	gen.set_meta(&"profile", "nether")
	Mc.world.register_generator(gen)
	assert_eq(Mc.world._sorted_generators().size(), 0, "主世界不选 nether profile 生成器")
	Mc.world._gen_chunk(0, 0)
	assert_eq(int(gen.get_meta(&"writes", 0)), 0, "主世界生成时该生成器零调用")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	assert_eq(Mc.world._sorted_generators().size(), 1, "下界选出 nether profile 生成器")
	var col = Mc.world._gen_chunk(0, 0)
	assert_eq(int(gen.get_meta(&"writes", 0)), 16 * 16, "nether 生成器在下界写了基岩层")
	assert_false(col.has_meta(&"mc_gen_task"), "生成完成的列无进行中标记")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	assert_eq(Mc.world._sorted_generators().size(), 0, "切回后生成器缓存随层失效")

func test_no_sky_layer_darkens_and_env_follows_layer() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var pos := Vector3i(8, 100, 8)
	var mat: ShaderMaterial = Mc.world.block_material
	assert_eq(Mc.world.get_sky_light(pos), 15, "主世界暴露格天光 15")
	assert_almost_eq(float(mat.get_shader_parameter(&"sky_factor")), 1.0, 0.001, "主世界 sky_factor 1")
	assert_almost_eq(float(mat.get_shader_parameter(&"ambient_light")), 0.0, 0.001, "主世界 ambient 0")
	assert_true(Mc.world._sky_rig.visible, "主世界天空仪可见")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	assert_eq(Mc.world.get_sky_light(pos), 0, "无天空层天光归零")
	assert_almost_eq(float(mat.get_shader_parameter(&"sky_factor")), 0.0, 0.001, "下界 sky_factor 0（切层当拍生效）")
	assert_almost_eq(float(mat.get_shader_parameter(&"ambient_light")), 0.1, 0.001, "下界 ambient_light 0.1")
	assert_false(Mc.world._sky_rig.visible, "下界隐藏天空仪")
	assert_eq(Mc.world._sky_color, Color8(51, 10, 0), "下界天色取 layer_defs.sky_color")
	Mc.clock.set_time_of_day(18000)
	assert_true(Mc.world.switch_layer(&"the_end"), "切末地")
	_empty_chunk(0, 0)
	assert_eq(Mc.world.get_sky_light(pos), 15, "末地 fixed_sky_factor：深夜仍 15")
	assert_eq(Mc.world._sky_color, Color8(24, 16, 32), "末地天色")
	assert_true(Mc.world._sky_rig.visible, "末地有天空")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	assert_true(Mc.world.get_sky_light(pos) < 15, "切回主世界：深夜天光随日夜变暗（缓存随层失效）")
	Mc.clock.set_time_of_day(6000)
	assert_eq(Mc.world.get_sky_light(pos), 15, "正午恢复 15")
	assert_almost_eq(float(mat.get_shader_parameter(&"ambient_light")), 0.0, 0.001, "切回 ambient 0")
	assert_true(Mc.world._sky_rig.visible, "切回天空仪可见")

func test_rain_suppressed_without_sky() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	FX.make_player(self, Vector3(8.5, 70, 8.5))
	Mc.world._weather._set_state(&"thunder")
	Mc.clock._tick()
	assert_true(Mc.world._rain.emitting, "主世界雷暴雨粒可见")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	Mc.clock._tick()
	assert_false(Mc.world._rain.emitting, "无天空层不渲染降水")
	assert_eq(Mc.world._weather.current, &"thunder", "天气状态本身保留")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	Mc.clock._tick()
	assert_true(Mc.world._rain.emitting, "切回后降水恢复")
	Mc.world._weather.reset(SEED)

func test_containers_isolate_per_layer_and_persist() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var pos := Vector3i(4, 70, 4)
	_chest(pos).set_slot(0, Mc.items.stack(&"minecraft:stick", 7))
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	assert_null(Mc.world.get_container(pos), "下界同坐标无主世界箱子")
	_chest(pos).set_slot(0, Mc.items.stack(&"minecraft:gold_ingot", 2))
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	assert_eq(Mc.world.get_container(pos).count_of(&"minecraft:stick"), 7, "主世界箱子内容完好")
	assert_eq(Mc.world.get_container(pos).count_of(&"minecraft:gold_ingot"), 0, "下界物品不串层")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "save 真")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "load 真")
	assert_null(Mc.world.get_container(pos), "载入列处于待提交态：is_loaded 为假")
	_commit(Vector2i(0, 0))
	assert_eq(Mc.world.get_container(pos).count_of(&"minecraft:stick"), 7, "提交后 mc:containers 恢复主世界箱子")
	Mc.world._end()
	Mc.world._begin(SEED, Mc.world.spawn_point)
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	assert_null(Mc.world.get_container(pos), "隔离：_end 后再进下界无箱子")

func test_containers_restore_from_layers_fragment() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var pos := Vector3i(4, 70, 4)
	_chest(pos).set_slot(0, Mc.items.stack(&"minecraft:stick", 7))
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	_chest(pos).set_slot(0, Mc.items.stack(&"minecraft:gold_ingot", 2))
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "下界活动时 save 真")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "load 真")
	assert_eq(Mc.world.current_layer(), &"nether", "载入后活动层 = 保存时活动层 nether")
	_commit(Vector2i(0, 0))
	assert_eq(Mc.world.get_container(pos).count_of(&"minecraft:gold_ingot"), 2, "下界箱子随活动层容器片段恢复")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	assert_eq(Mc.world.get_container(pos).count_of(&"minecraft:stick"), 7, "主世界箱子从 mc:layers 片段的 containers 恢复")
	assert_eq(Mc.world.get_container(pos).count_of(&"minecraft:gold_ingot"), 0, "层间容器不串")

func test_entities_stash_and_restore_across_layers() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	_floor(69)
	var a := Mc.entities.spawn(&"mc:item", Vector3(8.5, 70, 8.5),
		{"stack": {"item_id": "minecraft:stick", "count": 3}})
	assert_not_null(a, "主世界掉落物已生成")
	assert_eq(String(a.data.get("mc:layer", "")), "overworld", "生成时打层标签")
	var zb := Mc.entities.spawn(&"minecraft:zombie", Vector3(3.5, 70, 3.5))
	assert_not_null(zb, "僵尸已生成")
	zb.data.erase("armor")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	_floor(69)
	assert_eq(_items().size(), 0, "切层后主世界实体离开活动表")
	assert_eq(Mc.entities.all().filter(func(ev) -> bool: return ev.def.id == &"minecraft:zombie").size(), 0,
		"敌对生物不暂存")
	var b := Mc.entities.spawn(&"mc:item", Vector3(2.5, 70, 2.5),
		{"stack": {"item_id": "minecraft:gold_ingot", "count": 5}})
	assert_not_null(b, "下界掉落物已生成")
	assert_eq(String(b.data.get("mc:layer", "")), "nether", "下界实体标签 = nether")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	var items := _items()
	assert_eq(items.size(), 1, "切回后只有主世界掉落物")
	if items.size() == 1:
		assert_eq(_stack_of(items[0]), "minecraft:stick", "暂存实体数据完整")
		assert_eq(int((items[0].data["stack"] as Dictionary).get("count", 0)), 3, "暂存实体数量完整")
		assert_almost_eq(items[0].position.x, 8.5, 0.01, "暂存实体位置恢复")
		assert_eq(String(items[0].data.get("mc:layer", "")), "overworld", "恢复后标签仍是 overworld")
	assert_true(Mc.world.switch_layer(&"nether"), "再切下界")
	var nether_items := _items()
	assert_eq(nether_items.size(), 1, "再切下界：下界实体回到活动表")
	if nether_items.size() == 1:
		assert_eq(_stack_of(nether_items[0]), "minecraft:gold_ingot", "下界实体是下界那一个")

func test_entity_stash_persists_through_save_load() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities.spawn(&"mc:item", Vector3(8.5, 70, 8.5),
		{"stack": {"item_id": "minecraft:stick", "count": 3}})
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities.spawn(&"mc:item", Vector3(2.5, 70, 2.5),
		{"stack": {"item_id": "minecraft:gold_ingot", "count": 5}})
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "下界活动时 save 真")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "load 真")
	assert_eq(Mc.world.current_layer(), &"nether", "活动层 nether")
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities._physics_process(0.0)
	var nether_items := _items()
	assert_eq(nether_items.size(), 1, "下界掉落物从活动实体表恢复")
	if nether_items.size() == 1:
		assert_eq(_stack_of(nether_items[0]), "minecraft:gold_ingot", "恢复的是下界那一个")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	_empty_chunk(0, 0)
	Mc.entities._physics_process(0.0)
	var ow := _items()
	assert_eq(ow.size(), 1, "主世界掉落物从 mc:layer_entities 片段恢复")
	if ow.size() == 1:
		assert_eq(_stack_of(ow[0]), "minecraft:stick", "恢复的是主世界暂存的那一个")
	assert_true(Mc.world.switch_layer(&"nether"), "再切下界")
	assert_eq(_items().size(), 1, "再切回下界：下界掉落物仍在")

func test_pending_entities_survive_resave_without_visiting() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities.spawn(&"minecraft:villager", Vector3(2.5, 70, 2.5), {"persistent": true})
	Mc.entities.spawn(&"minecraft:wolf", Vector3(4.5, 70, 4.5), {"tamed": true})
	Mc.entities.spawn(&"mc:item", Vector3(6.5, 70, 6.5),
		{"stack": {"item_id": "minecraft:stick", "count": 3}})
	var want: Array = ["mc:item", "minecraft:villager", "minecraft:wolf"]
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "第一次 save")
	assert_eq(_meta_entity_ids(), want, "未改动区块里的三个实体写进 loose 清单")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "读档")
	assert_eq(_pending_ids(), want, "读档：区块不在内存，三个实体都进挂起表")
	assert_eq(Mc.entities.all().size(), 0, "实体还没出现")
	var ok2: bool = await Mc.save.save(SLOT)
	assert_true(ok2, "不去那个区块，立刻再存档")
	assert_eq(_meta_entity_ids(), want, "挂起表里的条目写进了存档")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "重新读档")
	assert_eq(_pending_ids(), want, "再读档：实体仍在")
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities._physics_process(0.0)
	var villager: McEntity = null
	var wolf: McEntity = null
	var stick: McEntity = null
	for e in Mc.entities.all():
		if e.def == null:
			continue
		if e.def.id == &"minecraft:villager":
			villager = e
		elif e.def.id == &"minecraft:wolf":
			wolf = e
		elif e.def.id == &"mc:item" and String((e.data.get("stack", {}) as Dictionary).get("item_id", "")) == "minecraft:stick":
			stick = e
	assert_not_null(villager, "区块加载后村民出现")
	assert_not_null(wolf, "区块加载后狼出现")
	assert_not_null(stick, "区块加载后掉落物出现")
	if villager != null:
		assert_true(bool(villager.data.get("persistent", false)), "村民仍是持久")
	if wolf != null:
		assert_true(bool(wolf.data.get("tamed", false)), "狼仍是驯服")
	if stick != null:
		assert_eq(int((stick.data["stack"] as Dictionary).get("count", 0)), 3, "掉落物数量 3")

func test_pending_regen_entries_keep_regen_rule() -> void:
	_fast()
	Mc.world._begin(SEED)
	Mc.entities._load_list([
		{"id": "minecraft:cow", "pos": [40.5, 70, 3.5], "regen": true},
		{"id": "minecraft:villager", "pos": [44.5, 70, 3.5], "data": {"persistent": true}},
	])
	assert_eq(_pending_ids(), ["minecraft:cow", "minecraft:villager"], "两条都挂起")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "save")
	var ids := _meta_entity_ids()
	assert_true(ids.has("minecraft:villager"), "挂起的持久条目进存档")
	assert_false(ids.has("minecraft:cow"), "挂起的可重生成类不进存档（regen 口径不变）")

func test_layer_switch_keeps_pending_ownership() -> void:
	_fast()
	Mc.world._begin(SEED)
	Mc.entities._load_list([
		{"id": "minecraft:villager", "pos": [4.5, 70, 4.5], "data": {"persistent": true}},
		{"id": "mc:item", "pos": [6.5, 70, 6.5],
			"data": {"stack": {"item_id": "minecraft:stick", "count": 3}}},
	])
	var want: Array = ["mc:item", "minecraft:villager"]
	assert_eq(_pending_ids(), want, "主世界挂起两条")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	assert_eq(_pending_ids(), [], "切层后挂起表清空")
	assert_eq(_stash_count("overworld"), 2, "主世界挂起条目转存层暂存")
	assert_eq(Mc.entities._save_list().size(), 0,
		"别的层的挂起条目不进当前层的存档清单（归 mc:layer_entities 片段）")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "下界活动时 save")
	assert_eq(_meta_entity_ids(), [], "当前层清单里没有它们")
	var layers: Dictionary = _meta().get("fragments", {}).get("mc:layer_entities", {}).get(
		"data", {}).get("layers", {})
	assert_eq((layers.get("overworld", []) as Array).size(), 2, "两条都在 mc:layer_entities 片段里")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	assert_eq(_pending_ids(), want, "切回后回到挂起表")
	assert_eq(_stash_count("overworld"), 0, "层暂存清空")

func test_world_end_clears_pending() -> void:
	_fast()
	Mc.world._begin(SEED)
	Mc.entities._load_list([
		{"id": "minecraft:villager", "pos": [4.5, 70, 4.5], "data": {"persistent": true}},
	])
	assert_eq(_pending_ids(), ["minecraft:villager"], "挂起一条")
	Mc.events.emit(&"world_ended", [])
	assert_eq(_pending_ids(), [], "世界结束清空挂起表")
	assert_eq(Mc.entities._save_list().size(), 0, "结束之后的存档清单里没有它")

func test_pending_entries_resave_vector_data_in_file_form() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	_floor(69)
	var nest := Vector3(3.5, 71.25, 9.5)
	Mc.entities.spawn(&"minecraft:villager", Vector3(2.5, 70, 2.5), {"persistent": true,
		"nest": {"pos": nest, "cell": Vector3i(1, 2, 3), "visits": [nest]}})
	Mc.entities.spawn(&"mc:item", Vector3(6.5, 70, 6.5), {"stack": {
		"item_id": "minecraft:stick", "count": 3, "data": {"from": Vector3(1.5, 70.0, 2.5)}}})
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "第一次 save")
	assert_eq(_meta_entity_ids(), ["mc:item", "minecraft:villager"], "两条都在 loose 清单里")
	_check_file_form("第一次存档（在场实体）", nest)
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "读档：区块不在内存，两条都进挂起表")
	assert_eq(_pending_ids(), ["mc:item", "minecraft:villager"], "挂起两条")
	var ok2: bool = await Mc.save.save(SLOT)
	assert_true(ok2, "不去那个区块，立刻再存档")
	assert_eq(_meta_entity_ids(), ["mc:item", "minecraft:villager"], "再存档：两条都还在 loose 清单里")
	_check_file_form("再存档（挂起条目）", nest)
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "再读档")
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities._physics_process(0.0)
	_check_live_form("再读档并加载区块后", nest)

func test_parked_pending_entries_keep_file_form() -> void:
	_fast()
	Mc.world._begin(SEED)
	var nest := Vector3(3.5, 71.25, 9.5)
	var entry := {"id": "minecraft:villager", "pos": [4.5, 70, 4.5], "data": {
		"persistent": true, "nest": {
			"pos": {"__v3__": [3.5, 71.25, 9.5]}, "cell": {"__v3i__": [1, 2, 3]},
			"visits": [{"__v3__": [3.5, 71.25, 9.5]}]}}}
	Mc.entities._load_list([entry])
	assert_eq(_pending_ids(), ["minecraft:villager"], "主世界挂起一条")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界：挂起条目转存层暂存")
	assert_eq(_stash_count("overworld"), 1, "层暂存里有它")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "下界活动时 save")
	_check_fragment_nest()
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "读档（存档时活动层是下界）")
	assert_eq(Mc.world.current_layer(), &"nether", "活动层 nether")
	assert_eq(_stash_count("overworld"), 1, "主世界条目从片段读回层暂存")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	assert_eq(_pending_ids(), ["minecraft:villager"], "回到挂起表")
	_empty_chunk(0, 0)
	_floor(69)
	Mc.entities._physics_process(0.0)
	_check_live_form("存读档后切回并加载区块", nest, false)

func _tagged(v: Variant, tag: String) -> bool:
	if not (v is Dictionary):
		return false
	var d: Dictionary = v
	return d.size() == 1 and d.has(tag) and d[tag] is Array

func _file_entry_data(id: String) -> Variant:
	for entry_v: Variant in _meta().get("entities", []):
		if entry_v is Dictionary and String((entry_v as Dictionary).get("id", "")) == id:
			return (entry_v as Dictionary).get("data", {})
	return null

func _check_file_form(label: String, nest: Vector3) -> void:
	var vd: Variant = _file_entry_data("minecraft:villager")
	assert_true(vd is Dictionary, label + "：村民条目在 loose 清单里")
	if vd is Dictionary:
		var nest_v: Variant = (vd as Dictionary).get("nest")
		var nd: Dictionary = nest_v if nest_v is Dictionary else {}
		assert_true(_tagged(nd.get("pos"), "__v3__"), label + "：nest.pos 写成 {__v3__: [x, y, z]}")
		assert_true(_tagged(nd.get("cell"), "__v3i__"), label + "：nest.cell 写成 {__v3i__: [x, y, z]}")
		var visits: Variant = nd.get("visits")
		assert_true(visits is Array and (visits as Array).size() == 1
				and _tagged((visits as Array)[0], "__v3__"), label + "：数组里的 Vector3 写成 __v3__")
		var back: Dictionary = Mc.entities._restore_data({"nest": nest_v})
		var bd: Dictionary = back.get("nest", {})
		assert_true(bd.get("pos") is Vector3 and (bd["pos"] as Vector3).is_equal_approx(nest),
			label + "：nest.pos 经引擎解码仍是 Vector3")
		assert_true(bd.get("cell") is Vector3i and (bd["cell"] as Vector3i) == Vector3i(1, 2, 3),
			label + "：nest.cell 经引擎解码仍是 Vector3i")
	var idd: Variant = _file_entry_data("mc:item")
	assert_true(idd is Dictionary, label + "：掉落物条目在 loose 清单里")
	if idd is Dictionary:
		var stack_v: Variant = (idd as Dictionary).get("stack")
		var sd: Dictionary = stack_v if stack_v is Dictionary else {}
		var inner: Variant = sd.get("data")
		var ind: Dictionary = inner if inner is Dictionary else {}
		assert_true(_tagged(ind.get("from"), "__v3__"), label + "：stack.data 里的 Vector3 写成 __v3__")
		assert_eq(String(sd.get("item_id", "")), "minecraft:stick", label + "：item_id 仍在")
		assert_eq(int(sd.get("count", 0)), 3, label + "：count 仍在")

func _check_fragment_nest() -> void:
	var layers: Dictionary = _meta().get("fragments", {}).get("mc:layer_entities", {}).get(
		"data", {}).get("layers", {})
	var entries: Variant = layers.get("overworld", [])
	assert_true(entries is Array and (entries as Array).size() == 1, "主世界条目在 mc:layer_entities 片段里")
	if not (entries is Array) or (entries as Array).is_empty():
		return
	var data_v: Variant = ((entries as Array)[0] as Dictionary).get("data", {})
	var data: Dictionary = data_v if data_v is Dictionary else {}
	var nest_v: Variant = data.get("nest")
	var nd: Dictionary = nest_v if nest_v is Dictionary else {}
	assert_true(_tagged(nd.get("pos"), "__v3__"), "片段里挂起过的条目：Vector3 仍是 {__v3__: [x, y, z]}")

func _check_live_form(label: String, nest: Vector3, with_item := true) -> void:
	var villager: McEntity = null
	var stick: McEntity = null
	for e in Mc.entities.all():
		if e == null or not is_instance_valid(e) or e.def == null:
			continue
		if e.def.id == &"minecraft:villager":
			villager = e
		elif e.def.id == &"mc:item" and String(_stack_of(e)) == "minecraft:stick":
			stick = e
	assert_not_null(villager, label + "：村民出现")
	if with_item:
		assert_not_null(stick, label + "：掉落物出现")
	if villager != null:
		var nest_v: Variant = villager.data.get("nest")
		var nd: Dictionary = nest_v if nest_v is Dictionary else {}
		assert_true(nd.get("pos") is Vector3, label + "：nest.pos 仍是 Vector3")
		if nd.get("pos") is Vector3:
			assert_true((nd["pos"] as Vector3).is_equal_approx(nest), label + "：nest.pos 数值不变")
		assert_true(nd.get("cell") is Vector3i, label + "：nest.cell 仍是 Vector3i")
		var visits: Variant = nd.get("visits")
		assert_true(visits is Array and (visits as Array).size() == 1
				and (visits as Array)[0] is Vector3, label + "：数组里的 Vector3 仍是 Vector3")
	if with_item and stick != null:
		var sd: Dictionary = stick.data.get("stack", {})
		assert_true(sd.get("item_id") is StringName, label + "：item_id 仍是 StringName")
		var inner: Variant = sd.get("data")
		assert_true(inner is Dictionary and (inner as Dictionary).get("from") is Vector3,
			label + "：stack.data.from 仍是 Vector3")

func _pending_ids() -> Array:
	var out: Array = []
	for c: Vector2i in Mc.entities._pending.keys():
		for entry_v: Variant in Mc.entities._pending[c]:
			out.append(String((entry_v as Dictionary).get("id", "")))
	out.sort()
	return out

func _stash_count(layer: String) -> int:
	return (Mc.entities._layer_stash.get(layer, []) as Array).size()

func _meta() -> Dictionary:
	var parsed: Variant = JSON.parse_string(
		FileAccess.get_file_as_string("user://mc/slot%d/meta.json" % SLOT))
	return parsed if parsed is Dictionary else {}

func _meta_entity_ids() -> Array:
	var out: Array = []
	for entry_v: Variant in _meta().get("entities", []):
		out.append(String((entry_v as Dictionary).get("id", "")))
	out.sort()
	return out

func test_active_layer_chunk_files_are_namespaced() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var gold := Vector3i(8, 72, 8)
	Mc.world.edit(gold, Mc.blocks.state(&"minecraft:gold_block"))
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	var obs := Vector3i(5, 40, 5)
	Mc.world.edit(obs, Mc.blocks.state(&"minecraft:obsidian"))
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "下界活动时 save 真")
	assert_true(FileAccess.file_exists("user://mc/slot5/c_nether.0_0.json"), "下界列写入带层前缀的文件")
	assert_false(FileAccess.file_exists("user://mc/slot5/c_0_0.json"), "下界列不覆盖主世界列文件")
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "load 真")
	assert_eq(Mc.world.current_layer(), &"nether", "载入后活动层 = nether")
	assert_eq(Mc.world.get_block(obs).def_id, &"minecraft:obsidian", "下界列从带层前缀文件恢复")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	assert_eq(Mc.world.get_block(gold).def_id, &"minecraft:gold_block", "主世界列从 mc:layers 片段恢复")
	assert_true(Mc.world.get_block(obs).is_air(), "下界方块不串入主世界")

func test_unload_and_restore_are_layer_aware() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var ow = Mc.world._column_at(Vector2i(0, 0))
	Mc.world.edit(Vector3i(8, 72, 8), Mc.blocks.state(&"minecraft:gold_block"))
	Mc.save._on_unload(ow, &"overworld")
	assert_true(FileAccess.file_exists("user://mc/slot5/c_0_0.json"), "主世界卸载落盘 c_0_0.json")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	_empty_chunk(0, 0)
	var ne = Mc.world._column_at(Vector2i(0, 0))
	Mc.world.edit(Vector3i(5, 40, 5), Mc.blocks.state(&"minecraft:obsidian"))
	Mc.save._on_unload(ne, &"nether")
	assert_true(FileAccess.file_exists("user://mc/slot5/c_nether.0_0.json"), "下界卸载落盘带层前缀")
	var back = Mc.save._restore_column(0, 0, &"nether")
	assert_not_null(back, "下界层还原到下界列")
	assert_eq(back.get_block(Vector3i(5, 40, 5)).def_id, &"minecraft:obsidian", "下界列内容正确")
	var leak = Mc.save._restore_column(0, 0, &"overworld")
	assert_not_null(leak, "主世界层还原到主世界列")
	assert_eq(leak.get_block(Vector3i(8, 72, 8)).def_id, &"minecraft:gold_block", "主世界列内容正确")
	assert_true(leak.get_block(Vector3i(5, 40, 5)).is_air(), "主世界列不含下界方块")
	assert_null(Mc.save._restore_column(0, 0, &"the_end"), "末地无存档列 → null")

func test_in_flight_generation_not_stashed() -> void:
	_fast()
	Mc.world._begin(SEED)
	var yields := [true]
	var col = Mc.world._gen_chunk(0, 0, func() -> bool:
		var y: bool = yields[0]
		yields[0] = false
		return y)
	assert_not_null(col, "切片生成返回进行中任务")
	var live = Mc.world._column_at(Vector2i(0, 0))
	assert_true(live.has_meta(&"mc_gen_task"), "进行中列带生成任务标记")
	assert_true(Mc.world.switch_layer(&"nether"), "切层")
	var snap: Dictionary = Mc.world._layers[&"overworld"]
	assert_false((snap["columns"] as Dictionary).has(Vector2i(0, 0)), "进行中列不进快照")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	assert_null(Mc.world._column_at(Vector2i(0, 0)), "切回后该列可重新生成")
	var done = Mc.world._gen_chunk(0, 0)
	assert_false(done.has_meta(&"mc_gen_task"), "生成完成后标记清除")
	_empty_chunk(2, 0)
	assert_false(Mc.world._column_at(Vector2i(2, 0)).has_meta(&"mc_gen_task"), "普通生成列无残留标记")

func test_waiters_fail_on_layer_switch() -> void:
	_fast()
	Mc.world._begin(SEED)
	var res: Array = []
	Mc.world.ready_at(Vector3(40, 70, 40)).connect(func(ok: bool) -> void:
		res.append(ok), CONNECT_ONE_SHOT)
	assert_true(Mc.world._ready_waiters.has(Vector2i(2, 2)), "等待者已登记")
	assert_true(Mc.world.switch_layer(&"nether"), "切层")
	assert_eq(res, [false], "旧层等待者被失败唤醒")
	assert_true(Mc.world._ready_waiters.is_empty(), "等待表清空")

func test_detached_break_rechecks_support() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.edit(Vector3i(8, 69, 8), stone, &"generation")
	var torch := Mc.blocks.state(&"minecraft:torch", {"attach": "floor"})
	Mc.world.edit(Vector3i(8, 70, 8), torch, &"generation")
	Mc.world.edit(Vector3i(8, 69, 8), McBlockState.new())
	Mc.world._block_updates.process_tick()
	Mc.world.edit(Vector3i(8, 69, 8), stone, &"generation")
	Mc.clock._tick()
	assert_eq(Mc.world.get_block(Vector3i(8, 70, 8)).def_id, &"minecraft:torch", "支撑在回调前恢复 → 火把保留")
	Mc.world.edit(Vector3i(8, 69, 8), McBlockState.new())
	Mc.world._block_updates.process_tick()
	Mc.clock._tick()
	assert_true(Mc.world.get_block(Vector3i(8, 70, 8)).is_air(), "仍无支撑 → 火把被移除")

func test_piston_moved_data_settles_at_once_and_follows_layer() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var piston := Vector3i(7, 70, 8)
	var src := Vector3i(9, 70, 8)
	var dst := Vector3i(8, 70, 8)
	Mc.world.edit(piston, Mc.blocks.state(&"minecraft:sticky_piston", {&"facing": "east"}), &"generation")
	Mc.world.edit(src, Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.set_block_data(src, {"k": 1})
	assert_true(bool(_Piston.retract(piston, Vector3i(1, 0, 0), true).ok), "粘性回拉")
	Mc.clock._tick()
	assert_eq(Mc.world.get_block(dst).def_id, &"minecraft:stone", "回拉当刻结算后石块到位")
	assert_eq(Mc.world.get_block_data(dst), {"k": 1}, "回拉当刻结算后数据已在，不靠延迟回调")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	assert_eq(Mc.world.get_block_data(dst), {}, "下界同名坐标没有这份数据")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	assert_eq(Mc.world.get_block_data(dst), {"k": 1}, "切回后数据仍在")
	for i in range(3):
		Mc.clock._tick()
	assert_eq(Mc.world.get_block_data(dst), {"k": 1}, "之后的刻里没有回调再改写这份数据")

func test_streamer_relayers_views_with_game() -> void:
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0})
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var p: Node3D = Mc.game.player
	var ow_pos := _Topo.floor_pos(p.global_position)
	var ow_block := Mc.world.get_block(ow_pos + Vector3i(0, -1, 0))
	var ow_cols: int = Mc.world._columns.size()
	assert_gt(ow_cols, 0, "主世界已有列")
	assert_gt(Mc.game._streamer._views.size(), 0, "主世界已有视图")
	assert_eq(Mc.game._streamer._views.size(), Mc.world._chunk_root.get_child_count(), "切层前视图数 = ChunkRoot 子节点数")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	assert_eq(Mc.world._chunk_root.get_child_count(), 0, "切层后旧层视图立即清空")
	assert_true(Mc.world._columns.is_empty(), "切层后旧层列离开活动表")
	assert_eq(Mc.world.current_layer(), &"nether", "活动层 nether")
	await Mc.world.ready_at(Vector3(8, 64, 8))
	assert_gt(Mc.world._columns.size(), 0, "下界列已流式生成")
	assert_eq(Mc.world.get_block(Vector3i(8, 0, 8)).def_id, &"minecraft:bedrock", "下界地形 = 下界生成器")
	for c: Vector2i in Mc.game._streamer._views.keys():
		assert_true(Mc.world._columns.has(c), "每个视图都对应活动层列 %s" % c)
	assert_eq(Mc.game._streamer._views.size(), Mc.world._chunk_root.get_child_count(), "下界视图数 = ChunkRoot 子节点数")
	for dx in range(-1, 2):
		for dy in range(-1, 2):
			for dz in range(-1, 2):
				Mc.world.edit(ow_pos + Vector3i(dx, dy, dz), McBlockState.new(), &"generation")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界（调度器作业内调用 → 视图重建延后到帧尾）")
	assert_eq(Mc.world._columns.size(), ow_cols, "切回后主世界列从快照恢复")
	assert_eq(Mc.world.get_block(ow_pos + Vector3i(0, -1, 0)).def_id, ow_block.def_id, "主世界方块完好")
	await get_tree().process_frame
	var views: int = Mc.game._streamer._views.size()
	assert_gte(views, ow_cols, "延后的 relayer 为每个恢复列重建视图")
	assert_eq(views, Mc.world._chunk_root.get_child_count(), "切回后视图数 = ChunkRoot 子节点数")
	for c: Vector2i in Mc.game._streamer._views.keys():
		assert_true(Mc.world._columns.has(c), "切回后每个视图都对应主世界列 %s" % c)
	await Mc.world.ready_at(p.global_position)
	assert_gt(Mc.game._streamer._views.size(), 0, "切回后视图存活")
	await get_tree().process_frame
	assert_true(Mc.world.switch_layer(&"nether"), "调度器作业外再切下界")
	var nether_cols: int = Mc.world._columns.size()
	assert_gt(nether_cols, 0, "下界快照列已恢复")
	assert_eq(Mc.game._streamer._views.size(), nether_cols, "作业外切层：旧层视图清空 + 恢复列同步重建视图")
	await Mc.world.ready_at(Vector3(8, 64, 8))
	await get_tree().process_frame
	assert_true(Mc.world.switch_layer(&"the_end"), "作业外切末地（无快照层）")
	assert_true(Mc.world._columns.is_empty(), "首次进入的层无快照列")
	assert_eq(Mc.world._chunk_root.get_child_count(), 0, "末地尚无视图")
	await Mc.world.ready_at(Vector3(8, 64, 8))
	await get_tree().process_frame
	assert_gt(Mc.world._columns.size(), 0, "末地列已流式生成")
	assert_true(Mc.world.switch_layer(&"nether"), "切回下界")
	assert_gte(Mc.world._columns.size(), nether_cols, "下界列从快照恢复（含停留期间新生成的列）")
	assert_eq(Mc.game._streamer._views.size(), Mc.world._columns.size(), "作业外切层：恢复列同步重建视图")
	assert_eq(Mc.world._chunk_root.get_child_count(), Mc.game._streamer._views.size(), "视图数 = ChunkRoot 子节点数")
	for c: Vector2i in Mc.game._streamer._views.keys():
		assert_true(Mc.world._columns.has(c), "每个视图都对应下界列 %s" % c)
	Mc.hooks.reset(h)

func test_travel_switches_layer_end_to_end() -> void:
	_fast()
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var pl := McPlayer.new()
	add_child_autofree(pl)
	var seen: Array = []
	var sid := Mc.events.on(&"layer_changed", func(prev: StringName, id: StringName) -> void:
		seen.append([prev, id]))
	assert_true(_Portal.travel(pl, &"nether", Vector3(1, 2, 3)), "travel 真")
	assert_eq(seen, [[&"overworld", &"nether"]], "layer_changed 派发一次")
	assert_eq(pl.global_position, Vector3(1, 2, 3), "玩家已传送")
	assert_true(_Portal.travel(pl, &"nether", Vector3(1, 2, 3)), "同层 travel 返回真")
	assert_eq(seen.size(), 1, "同层不重复派发")
	Mc.events.off(sid)
