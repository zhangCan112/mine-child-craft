extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Portal := preload("res://mc_engine/internal/portal_engine.gd")
const _EB := preload("res://mc_engine/internal/elytra_bosses.gd")
const _Adv := preload("res://mc_engine/internal/advancements_stats.gd")
const _Resolver := preload("res://mc_engine/internal/pack_resolver.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const VANILLA := "res://packs/vanilla"
const ATLAS_JSON := "res://packs/vanilla/textures/atlas/block_atlas.json"
const SEED: int = 42
const SLOT: int = 9

const M7_BLOCKS: Array[StringName] = [
	&"minecraft:netherrack", &"minecraft:soul_sand", &"minecraft:glowstone",
	&"minecraft:nether_bricks", &"minecraft:nether_quartz_ore", &"minecraft:end_stone",
	&"minecraft:end_portal_frame", &"minecraft:dragon_egg",
]
const AUDIT_BLOCKS: Array[StringName] = [
	&"minecraft:bone_block", &"minecraft:emerald_block", &"minecraft:green_wool",
	&"minecraft:lapis_block", &"minecraft:light_gray_wool", &"minecraft:raw_copper_block",
	&"minecraft:raw_gold_block", &"minecraft:raw_iron_block", &"minecraft:red_mushroom",
	&"minecraft:brown_mushroom", &"minecraft:red_wool", &"minecraft:white_stained_glass",
	&"minecraft:yellow_stained_glass",
]

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _put_empty_column(c: Vector2i) -> void:
	var col := _Column.new(c.x, c.y)
	col.state = _Column._GENERATED
	Mc.world._put_column(c, col)

func test_m7_blocks_registered_and_atlas_fourth_wave() -> void:
	for id in M7_BLOCKS:
		assert_true(Mc.blocks.has(id), String(id) + " 已注册")
	var glow := Mc.blocks.get_def(&"minecraft:glowstone")
	assert_eq(glow.light_emission, 15, "萤石 light_emission = 15")
	var frame := Mc.blocks.get_def(&"minecraft:end_portal_frame")
	assert_almost_eq(frame.hardness, -1.0, 0.0001, "末地折跃框架 hardness = -1 不可破坏")
	assert_eq(frame.light_emission, 1, "末地折跃框架微光 1")
	var egg := Mc.blocks.get_def(&"minecraft:dragon_egg")
	assert_eq(egg.light_emission, 1, "龙蛋 light_emission = 1")
	assert_eq(Mc.blocks.get_def(&"minecraft:soul_sand").hitbox, "full", "灵魂沙整体碰撞")
	assert_true(Mc.blocks.has(&"minecraft:nether_quartz_ore"), "1.21.4 正名 nether_quartz_ore")
	var atlas_v: Variant = load(ATLAS_JSON)
	assert_true(atlas_v is JSON, "block_atlas.json 可加载")
	var atlas: Dictionary = (atlas_v as JSON).data
	var meta: Dictionary = atlas["_meta"]
	assert_eq(int(meta["grid"]), 32, "图集 grid 保持 32（512²）")
	assert_true(int(meta["slots"]) <= 1024, "图集总槽 ≤ 1024（实际 %d）" % int(meta["slots"]))
	assert_eq(atlas.size() - 1, 249, "图集映射恰 249 块（98 既有 + 4 功能站 + 72 结构模板方块 + 11 传送门/红石方块 + 1 凋灵骷髅头颅 + 41 红石输入与输出元件 + 9 感应类元件：铜块、标靶、阳光探测器、陷阱箱、铜灯、两种幽匿感测体、tripwire 钩、tripwire + 13 道具体检第二批：骨块、绿宝石块、三种羊毛、青金石块、三种粗金属块、两种蘑菇、两种染色玻璃）")
	for id in M7_BLOCKS:
		assert_true(atlas.has(String(id)), "图集第四波含 " + String(id))
		var entry: Dictionary = atlas[String(id)]
		assert_gt(entry.size(), 0, String(id) + " 有贴图槽")
		for slot: String in entry.keys():
			if slot == "states":
				continue
			var rect: Array = entry[slot]
			assert_eq(rect.size(), 4, "%s %s 槽为四元矩形" % [String(id), slot])
			for v: Variant in rect:
				var f := float(v)
				assert_true(f >= 0.0 and f <= 1.0, "%s %s 槽坐标在 [0,1] 内" % [String(id), slot])
	for id: StringName in AUDIT_BLOCKS:
		if not atlas.has(String(id)):
			assert_true(false, "图集道具体检第二批含 " + String(id))
			continue
		var entry2: Dictionary = atlas[String(id)]
		assert_gt(entry2.size(), 0, String(id) + " 有贴图槽")
		for slot: String in entry2.keys():
			if slot == "states":
				continue
			var rect2: Array = entry2[slot]
			assert_eq(rect2.size(), 4, "%s %s 槽为四元矩形" % [String(id), slot])
			for v: Variant in rect2:
				var f := float(v)
				assert_true(f >= 0.0 and f <= 1.0, "%s %s 槽坐标在 [0,1] 内" % [String(id), slot])
	assert_eq(((atlas["minecraft:bone_block"] as Dictionary).size() if atlas.has("minecraft:bone_block") else -1), 3,
		"骨块有顶 / 侧 / 底三个面槽")
	assert_eq(((atlas["minecraft:red_mushroom"] as Dictionary).size() if atlas.has("minecraft:red_mushroom") else -1), 1,
		"蘑菇只有一个十字面槽")

func test_nether_portal_frame_travel_and_terrain() -> void:
	Mc.world._begin(SEED)
	_put_empty_column(Vector2i.ZERO)
	var obs := Mc.blocks.state(&"minecraft:obsidian")
	for x in range(2, 6):
		for y in range(64, 69):
			assert_true(Mc.world.edit(Vector3i(x, y, 0), obs, &"test"), "黑曜石框 %d,%d" % [x, y])
	for x in range(3, 5):
		for y in range(65, 68):
			assert_true(Mc.world.edit(Vector3i(x, y, 0), McBlockState.new(), &"test"), "框内掏空")
	var r: Dictionary = _Portal.detect_nether_frame(Vector3i(3, 65, 0), &"x")
	assert_true(bool(r.get("ok", false)), "4×5 黑曜石框检测通过")
	assert_eq(int(r.get("width", 0)), 4, "框宽 4")
	assert_eq(int(r.get("height", 0)), 5, "框高 5")
	var mapped := _Portal.map_nether_pos(Vector3(80, 64, -160), &"overworld", &"nether")
	assert_eq(mapped, Vector3(10, 64, -20), "主世界 → 下界 8:1 映射")
	var p := McPlayer.new()
	add_child_autofree(p)
	assert_true(_Portal.travel(p, &"nether", mapped), "travel 切层并传送")
	assert_eq(Mc.world.current_layer(), &"nether", "当前层 = nether")
	assert_eq(p.global_position, Vector3(10, 64, -20), "玩家落至映射点")
	var col_n = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_n, "下界列真实生成")
	assert_eq(Mc.world.get_block(Vector3i(8, 0, 8)).def_id, &"minecraft:bedrock", "下界底基岩")
	assert_eq(Mc.world.get_block(Vector3i(8, 127, 8)).def_id, &"minecraft:bedrock", "下界顶基岩")
	assert_eq(Mc.world.get_block(Vector3i(8, 10, 8)).def_id, &"minecraft:netherrack", "洞腔实心 = 地狱岩")
	for y in range(28, 32):
		assert_eq(Mc.world.get_block(Vector3i(8, y, 8)).def_id, &"minecraft:lava", "熔岩海 y=%d" % y)
	var lava_n: int = 0
	var air_n: int = 0
	for lx in range(16):
		for lz in range(16):
			for y in range(28, 32):
				if Mc.world.get_block(Vector3i(lx, y, lz)).def_id == &"minecraft:lava":
					lava_n += 1
			for y in range(32, 121):
				if Mc.world.get_block(Vector3i(lx, y, lz)).is_air():
					air_n += 1
	assert_eq(lava_n, 16 * 16 * 4, "熔岩海整层铺满")
	assert_gt(air_n, 0, "3D 噪声洞腔空气出现（%d 格）" % air_n)

func test_end_island_dragon_chain_elytra_and_wither() -> void:
	Mc.world._begin(SEED)
	assert_true(Mc.world.switch_layer(&"the_end"), "切至末地")
	_Adv.record_stat(&"custom", &"enter_nether")
	assert_true(_Adv.has_advancement(&"enter_nether"), "入下界进度解锁（free_the_end 前置）")
	var col_e = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_e, "末地主岛列生成")
	assert_eq(Mc.world.get_block(Vector3i(8, 60, 8)).def_id, &"minecraft:end_stone", "主岛末地石")
	assert_true(Mc.world.get_block(Vector3i(8, 40, 8)).is_air(), "主岛悬空")
	var col_p = Mc.world._gen_chunk(2, 0)
	assert_not_null(col_p, "黑曜石柱列生成")
	assert_eq(Mc.world.get_block(Vector3i(36, 64, 0)).def_id, &"minecraft:obsidian", "黑曜石柱穿过主岛")
	var obs_top := -1
	for y in range(65, 96):
		if Mc.world.get_block(Vector3i(36, y, 0)).def_id == &"minecraft:obsidian":
			obs_top = y
	assert_gt(obs_top, 64, "柱顶高出主岛（y=%d）" % obs_top)
	var pc := Vector3i(8, 65, 8)
	var frame_st := Mc.blocks.state(&"minecraft:end_portal_frame")
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			var on_x: bool = absi(dx) == 2
			var on_z: bool = absi(dz) == 2
			if on_x == on_z:
				continue
			var fp := pc + Vector3i(dx, 0, dz)
			assert_true(Mc.world.edit(fp, frame_st, &"test"), "末地折跃框架 %s" % str(fp))
			Mc.world.set_block_data(fp, {"eye": true})
	assert_true(_Portal.is_end_portal_ready(pc), "12 眼末地折跃门激活")
	var center := Vector3(8, 66, 8)
	var dragon := _EB.create_dragon(center, [Vector3(36, 66, 0), Vector3(-20, 66, 20)])
	assert_almost_eq(float(dragon["hp"]), 200.0, 0.0001, "末影龙初始 200")
	assert_eq(dragon["phase"], &"circling", "初始盘旋")
	_EB.step_dragon(dragon, center)
	assert_almost_eq(float(dragon["hp"]), 200.0, 0.0001, "存活水晶回血封顶")
	_EB.destroy_crystal(dragon, 0)
	assert_almost_eq(float(dragon["hp"]), 190.0, 0.001, "摧毁绑定水晶爆发 10 伤")
	_EB.step_dragon(dragon, center)
	assert_almost_eq(float(dragon["hp"]), 190.1, 0.001, "余水晶每刻回血 0.1")
	_EB.destroy_crystal(dragon, 0)
	assert_eq((dragon["crystals"] as Array).size(), 0, "水晶全毁")
	_EB.damage_dragon(dragon, 200.0)
	assert_true(bool(dragon["dead"]), "末影龙被击败")
	assert_true(bool(dragon["portal_open"]), "返回传送门开启")
	assert_eq(dragon["egg_pos"], center + Vector3(0, 4, 0), "龙蛋位 = 中心上方 4 格")
	var egg_pos := Vector3i(center) + Vector3i(0, 4, 0)
	assert_true(Mc.world.edit(egg_pos, Mc.blocks.state(&"minecraft:dragon_egg"), &"test"), "龙蛋落位")
	assert_eq(Mc.world.get_block(egg_pos).def_id, &"minecraft:dragon_egg", "龙蛋方块写入末地")
	_Adv.record_stat(&"custom", &"kill_ender_dragon")
	assert_true(_Adv.has_advancement(&"free_the_end"), "击龙沿父链解锁 free_the_end")
	var rules_cb := Mc.hooks.get_hook(&"rule")
	assert_true(rules_cb.is_valid(), "vanilla rule 钩子在位")
	var glide_rules: Dictionary = {
		"elytra_glide_drag": float(rules_cb.call(&"elytra_glide_drag", 0.0)),
		"elytra_lift_factor": float(rules_cb.call(&"elytra_lift_factor", 0.0)),
		"elytra_firework_boost": float(rules_cb.call(&"elytra_firework_boost", 0.0)),
	}
	assert_almost_eq(float(glide_rules["elytra_glide_drag"]), 0.99, 0.0001, "vanilla 滑翔阻尼 0.99")
	var dive := _EB.step_glide(Vector3(0, -2.0, -0.2), -0.8, 0.0, glide_rules)
	assert_gt(Vector2(dive.x, dive.z).length(), 0.2, "俯冲把掉落转成前向加速")
	var climb := _EB.step_glide(Vector3(2.0, -0.05, 0), 0.5, 0.0, glide_rules)
	assert_gt(climb.y, -0.05, "抬升把速度转成升力")
	var boosted := _EB.apply_firework_boost(Vector3(0, 0, -1), Vector3(0, 0, -1), glide_rules)
	assert_almost_eq(boosted.length() - 1.0, 1.5, 0.0001, "烟花沿视线推进 1.5")
	var base := Vector3i(20, 65, 20)
	var col_w = Mc.world._gen_chunk(1, 1)
	assert_not_null(col_w, "凋灵建造列生成")
	var souls: Array = [Vector3i(0, 0, 0), Vector3i(1, 0, 0), Vector3i(2, 0, 0), Vector3i(1, 1, 0)]
	var skulls: Array = [Vector3i(0, 1, 0), Vector3i(1, 2, 0), Vector3i(2, 1, 0)]
	for off: Vector3i in souls:
		assert_true(Mc.world.edit(base + off, Mc.blocks.state(&"minecraft:soul_sand"), &"test"),
			"灵魂沙 T 座 %s" % str(off))
	for off2: Vector3i in skulls:
		assert_true(Mc.world.edit(base + off2, Mc.blocks.state(&"minecraft:cobblestone"), &"test"),
			"头颅占位 %s" % str(off2))
	var cells := _EB.detect_wither_pattern(base, &"minecraft:soul_sand", &"minecraft:cobblestone")
	assert_eq(cells.size(), 7, "凋灵建造 7 格结构识别")
	var wither := _EB.create_wither()
	assert_almost_eq(float(wither["hp"]), 300.0, 0.0001, "凋灵初始 300")
	var charge_arrow := _EB.damage_wither(wither, 10.0, true)
	assert_almost_eq(float(charge_arrow["dealt"]), 0.0, 0.0001, "充能期免疫箭矢")
	for i in range(220):
		_EB.step_wither(wither)
	assert_false(bool(wither["armored"]), "满血未入二阶段")
	wither["hp"] = 100.0
	_EB.step_wither(wither)
	assert_true(bool(wither["armored"]), "半血以下进入二阶段护甲")
	var phase2_arrow := _EB.damage_wither(wither, 10.0, true)
	assert_almost_eq(float(phase2_arrow["dealt"]), 0.0, 0.0001, "二阶段免疫箭矢")
	var melee := _EB.damage_wither(wither, 200.0, false)
	assert_almost_eq(float(melee["dealt"]), 200.0, 0.0001, "二阶段近战全额")
	assert_true(bool(wither["dead"]), "凋灵被近战击杀")

func test_endgame_save_roundtrip_restores_layers_and_advancements() -> void:
	Mc.world._begin(SEED)
	_put_empty_column(Vector2i.ZERO)
	_Adv.record_stat(&"mined", &"minecraft:oak_log", 3)
	_Adv.record_stat(&"custom", &"enter_nether")
	assert_true(Mc.world.edit(Vector3i(4, 70, 4), Mc.blocks.state(&"minecraft:gold_block"), &"test"),
		"主世界金块标记")
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	var col_n = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_n, "下界列生成")
	assert_true(Mc.world.edit(Vector3i(8, 40, 8), Mc.blocks.state(&"minecraft:glowstone"), &"test"),
		"下界萤石标记")
	assert_true(Mc.world.switch_layer(&"the_end"), "切末地")
	var col_e = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_e, "末地列生成")
	assert_true(Mc.world.edit(Vector3i(8, 66, 8), Mc.blocks.state(&"minecraft:dragon_egg"), &"test"),
		"末地龙蛋标记")
	assert_true(Mc.world.switch_layer(&"overworld"), "存档前切回主世界")
	assert_eq(Mc.world.current_layer(), &"overworld", "存档时活动层 = overworld")
	assert_eq(Mc.world.get_block(Vector3i(4, 70, 4)).def_id, &"minecraft:gold_block", "切层往返主世界标记完好")
	assert_true(Mc.world.get_block(Vector3i(8, 66, 8)).is_air(), "末地龙蛋不泄入主世界")
	assert_true(await Mc.save.save(SLOT), "终局存档写盘")
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "读档成功")
	assert_eq(Mc.world.current_layer(), &"overworld", "载入后活动层 = overworld")
	assert_eq(Mc.world.get_block(Vector3i(4, 70, 4)).def_id, &"minecraft:gold_block", "主世界标记恢复")
	assert_true(Mc.world.get_block(Vector3i(8, 40, 8)).is_air(), "下界萤石不泄入主世界")
	assert_eq(_Adv.get_stat(&"mined", &"minecraft:oak_log"), 3, "mc:advancements 统计往返")
	assert_true(_Adv.has_advancement(&"enter_nether"), "mc:advancements 解锁态往返")
	assert_true(Mc.world.switch_layer(&"nether"), "载入后切下界")
	assert_eq(Mc.world.current_layer(), &"nether", "活动层 = nether")
	assert_eq(Mc.world.get_block(Vector3i(8, 40, 8)).def_id, &"minecraft:glowstone", "下界萤石恢复")
	assert_eq(Mc.world.get_block(Vector3i(8, 0, 8)).def_id, &"minecraft:bedrock", "下界地形随列恢复")
	assert_eq(Mc.world.get_block(Vector3i(8, 10, 8)).def_id, &"minecraft:netherrack", "地狱岩恢复")
	assert_true(Mc.world.switch_layer(&"the_end"), "载入后切末地")
	assert_eq(Mc.world.get_block(Vector3i(8, 66, 8)).def_id, &"minecraft:dragon_egg", "末地龙蛋恢复")
	assert_eq(Mc.world.get_block(Vector3i(8, 60, 8)).def_id, &"minecraft:end_stone", "末地主岛恢复")

func test_pack_resolver_topology_and_cycle_rejection() -> void:
	var manifests: Array[Dictionary] = [
		{"id": "vanilla", "depends": [], "priority": -1000},
		{"id": "base", "depends": ["vanilla"], "priority": 0},
		{"id": "addon_a", "depends": ["base"], "priority": 10},
		{"id": "addon_b", "depends": ["base"], "priority": 5},
	]
	var res := _Resolver.resolve(manifests)
	assert_true(bool(res.get("ok", false)), "拓扑解析通过")
	var ids: Array[String] = []
	for m_v: Variant in res.get("order", []):
		ids.append(String((m_v as Dictionary).get("id", "")))
	assert_eq(ids, ["vanilla", "base", "addon_b", "addon_a"] as Array[String], "加载序 = priority 升序稳定拓扑")
	var cycle: Array[Dictionary] = [
		{"id": "a", "depends": ["b"], "priority": 0},
		{"id": "b", "depends": ["a"], "priority": 0},
	]
	var bad := _Resolver.resolve(cycle)
	assert_false(bool(bad.get("ok", true)), "A↔B 成环拒绝")
	assert_ne(String(bad.get("error", "")), "", "成环错误信息非空")
	assert_eq((bad.get("order", []) as Array).size(), 0, "成环不回半加载序")
	var missing: Array[Dictionary] = [
		{"id": "vanilla", "depends": [], "priority": -1000},
		{"id": "base", "depends": ["ghost"], "priority": 0},
	]
	var bad2 := _Resolver.resolve(missing)
	assert_false(bool(bad2.get("ok", true)), "缺失依赖拒绝")
