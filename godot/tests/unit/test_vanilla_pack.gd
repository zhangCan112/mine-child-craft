extends GutTest

const _Section := preload("res://mc_engine/internal/section.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const DIR := "res://packs/vanilla"

const BLOCK_SUBSET: Array[StringName] = [
	&"minecraft:stone", &"minecraft:dirt", &"minecraft:grass_block", &"minecraft:cobblestone",
	&"minecraft:oak_log", &"minecraft:oak_leaves", &"minecraft:oak_planks", &"minecraft:sand",
	&"minecraft:gravel", &"minecraft:water", &"minecraft:bedrock", &"minecraft:coal_ore",
	&"minecraft:iron_ore", &"minecraft:copper_ore", &"minecraft:gold_ore", &"minecraft:diamond_ore",
	&"minecraft:redstone_ore", &"minecraft:lapis_ore", &"minecraft:emerald_ore", &"minecraft:obsidian",
	&"minecraft:crafting_table", &"minecraft:furnace", &"minecraft:torch", &"minecraft:oak_sapling",
	&"minecraft:short_grass", &"minecraft:dead_bush", &"minecraft:dandelion", &"minecraft:poppy",
	&"minecraft:blue_orchid", &"minecraft:allium", &"minecraft:oxeye_daisy", &"minecraft:cornflower",
	&"minecraft:lily_of_the_valley", &"minecraft:glass", &"minecraft:sandstone", &"minecraft:clay",
	&"minecraft:ice", &"minecraft:snow_block", &"minecraft:mossy_cobblestone", &"minecraft:coal_block",
	&"minecraft:iron_block", &"minecraft:gold_block", &"minecraft:diamond_block", &"minecraft:bookshelf",
	&"minecraft:tnt",
]

const ITEM_SUBSET: Array[StringName] = [
	&"minecraft:wooden_pickaxe", &"minecraft:wooden_axe", &"minecraft:wooden_shovel", &"minecraft:wooden_sword",
	&"minecraft:stone_pickaxe", &"minecraft:stone_axe", &"minecraft:stone_shovel", &"minecraft:stone_sword",
	&"minecraft:iron_pickaxe", &"minecraft:iron_axe", &"minecraft:iron_shovel", &"minecraft:iron_sword",
	&"minecraft:diamond_pickaxe", &"minecraft:diamond_axe", &"minecraft:diamond_shovel", &"minecraft:diamond_sword",
	&"minecraft:stick", &"minecraft:coal", &"minecraft:charcoal", &"minecraft:oak_log",
	&"minecraft:oak_planks", &"minecraft:cobblestone", &"minecraft:dirt", &"minecraft:crafting_table",
	&"minecraft:furnace", &"minecraft:torch", &"minecraft:apple", &"minecraft:bread",
	&"minecraft:raw_iron", &"minecraft:diamond", &"minecraft:flint",
]

func after_each() -> void:
	Mc.packs.unload(&"vanilla")

func test_touch_look_sens_is_rule() -> void:
	assert_almost_eq(float(_Rule.value(&"touch_look_sens")), 0.0, 0.0001, "零包缺省 0.0")
	assert_true(Mc.packs.load(DIR))
	assert_almost_eq(float(_Rule.value(&"touch_look_sens")), 1.0, 0.0001, "vanilla rules.json touch_look_sens 1.0")

func test_load_counts_subset() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_true(Mc.packs.has(&"vanilla"))
	var bcount := 0
	for id in BLOCK_SUBSET:
		if Mc.blocks.has(id):
			bcount += 1
	assert_true(bcount >= 40, "方块子集命中 >= 40（实际 %d）" % bcount)
	var icount := 0
	for id in ITEM_SUBSET:
		if Mc.items.has(id):
			icount += 1
	assert_true(icount >= 16, "物品子集命中 >= 16（实际 %d）" % icount)

func test_hardness_values() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:dirt").hardness, 0.5, 0.0001)
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:stone").hardness, 1.5, 0.0001)
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:oak_log").hardness, 2.0, 0.0001)
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:obsidian").hardness, 50.0, 0.0001)
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:bedrock").hardness, -1.0, 0.0001)
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:torch").hardness, 0.0, 0.0001)
	assert_almost_eq(Mc.blocks.get_def(&"minecraft:water").hardness, 100.0, 0.0001)

func test_tags_replaceable_and_mineable() -> void:
	assert_true(Mc.packs.load(DIR))
	var rep := Mc.blocks.in_tag(&"minecraft:replaceable")
	assert_true(rep.has(&"minecraft:water"), "replaceable 含水")
	assert_true(rep.has(&"minecraft:short_grass"), "replaceable 含草丛")
	for flower in [&"minecraft:dandelion", &"minecraft:poppy", &"minecraft:blue_orchid",
			&"minecraft:allium", &"minecraft:oxeye_daisy", &"minecraft:cornflower",
			&"minecraft:lily_of_the_valley", &"minecraft:oak_sapling", &"minecraft:torch"]:
		assert_false(rep.has(flower), "replaceable 不含花/树苗/火把：" + String(flower))
	var pick := Mc.blocks.in_tag(&"minecraft:mineable/pickaxe")
	assert_true(pick.has(&"minecraft:stone"), "mineable/pickaxe 含石")
	assert_true(pick.has(&"minecraft:coal_ore"), "mineable/pickaxe 含煤矿")
	assert_true(Mc.blocks.in_tag(&"minecraft:needs_iron_tool").has(&"minecraft:diamond_ore"))
	assert_true(Mc.blocks.in_tag(&"minecraft:needs_iron_tool").has(&"minecraft:redstone_ore"))
	assert_true(Mc.blocks.in_tag(&"minecraft:needs_diamond_tool").has(&"minecraft:obsidian"))

func test_torch_furnace_water_flags() -> void:
	assert_true(Mc.packs.load(DIR))
	var torch := Mc.blocks.get_def(&"minecraft:torch")
	assert_eq(torch.support, &"floor")
	assert_eq(torch.light_emission, 14)
	assert_eq(torch.hitbox, "none")
	assert_eq(torch.render_kind, &"cross")
	assert_eq(Mc.blocks.get_def(&"minecraft:furnace").light_emission_lit, 13)
	assert_eq(Mc.blocks.get_def(&"minecraft:oak_leaves").light_opacity, 1)
	var water := Mc.blocks.get_def(&"minecraft:water")
	assert_true(water.is_fluid)
	assert_true(water.is_replaceable)
	assert_eq(water.light_opacity, 1)

func test_leaves_cull_self_flag() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_false(Mc.blocks.get_def(&"minecraft:oak_leaves").cull_self, "oak_leaves cull_self = false（包数据）")
	assert_true(Mc.blocks.get_def(&"minecraft:stone").cull_self, "stone 缺省 cull_self = true")
	assert_true(Mc.blocks.get_def(&"minecraft:glass").cull_self, "glass 未标记（剔面口径本票不动）")
	var sec := _Section.new(0)
	var i_leaf := sec.index_of(Mc.blocks.state(&"minecraft:oak_leaves"))
	var i_stone := sec.index_of(Mc.blocks.state(&"minecraft:stone"))
	var i_water := sec.index_of(Mc.blocks.state(&"minecraft:water"))
	sec.ids[0] = i_leaf
	var st := _Streamer.new()
	st._world = Mc.world
	var opaque: PackedByteArray = st._pal_table(sec, "opaque")
	assert_eq(opaque[i_leaf], 2, "叶 opaque = 2（分层实心：遮挡他者、同类相邻不剔）")
	assert_eq(opaque[i_stone], 1, "石 opaque = 1")
	assert_eq(opaque[i_water], 0, "水 opaque = 0")
	assert_eq((st._pal_table(sec, "solid") as PackedByteArray)[i_leaf], 1, "叶 solid = 1")
	assert_eq(st._section_solid(sec)[0], 2, "_section_solid → border 三态：叶格 = 2（邻区段叶|叶不剔）")
	st.free()

func test_tool_defs_and_stack() -> void:
	assert_true(Mc.packs.load(DIR))
	var wp := Mc.items.get_def(&"minecraft:wooden_pickaxe")
	assert_eq(wp.tool.get("type"), "pickaxe")
	assert_eq(wp.tool.get("tier"), 0)
	assert_eq(wp.tool.get("speed"), 2)
	assert_eq(wp.durability, 59)
	assert_eq(wp.max_stack, 1)
	var dp := Mc.items.get_def(&"minecraft:diamond_pickaxe")
	assert_eq(dp.tool.get("speed"), 8)
	assert_eq(dp.tool.get("tier"), 3)
	assert_eq(Mc.items.stack(&"minecraft:stick", 99).count, 64)
	assert_eq(Mc.items.get_def(&"minecraft:oak_log").place_block, &"minecraft:oak_log")
	var bread := Mc.items.get_def(&"minecraft:bread")
	assert_almost_eq(bread.food.x, 5.0, 0.0001)
	assert_almost_eq(bread.food.y, 6.0, 0.0001)

func test_rule_hook_and_unload_rollback() -> void:
	assert_true(Mc.packs.load(DIR))
	var rule := Mc.hooks.get_hook(&"rule")
	assert_true(rule.is_valid(), "rule 钩子已注册")
	assert_almost_eq(rule.call(&"gravity", 0.0), 0.08, 0.000001)
	assert_almost_eq(rule.call(&"jump_velocity", 0.0), 0.42, 0.000001)
	assert_almost_eq(rule.call(&"reach_block", 0.0), 4.5, 0.000001)
	assert_eq(rule.call(&"item_despawn_ticks", 0), 6000)
	assert_eq(rule.call(&"nope", 7), 7, "未知 rule 回缺省")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(Mc.blocks.has(&"minecraft:stone"))
	assert_false(Mc.hooks.get_hook(&"rule").is_valid(), "unload 后 rule 回缺省（钩子已撤销）")

func test_generators_pack_owned_roundtrip() -> void:
	var base := Mc.world._generators.size()
	assert_true(Mc.packs.load(DIR))
	assert_eq(Mc.world._generators.size(), base + 12, "load(vanilla) → 生成器随包注册 12 个（plains 4 + overworld 6 + nether/end 2）")
	assert_eq(Mc.world._sorted_generators().size(), 6, "默认 overworld 档生效 6 个")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_eq(Mc.world._generators.size(), base, "unload → 生成器随包回滚（回到基线）")
	assert_true(Mc.packs.load(DIR))
	assert_eq(Mc.world._generators.size(), base + 12, "再 load → 12（round-trip）")

func test_food_values_and_icons() -> void:
	assert_true(Mc.packs.load(DIR))
	var expect := {
		&"minecraft:apple": Vector2(4.0, 2.4),
		&"minecraft:bread": Vector2(5.0, 6.0),
		&"minecraft:porkchop": Vector2(3.0, 1.8),
		&"minecraft:beef": Vector2(3.0, 1.8),
		&"minecraft:cooked_porkchop": Vector2(8.0, 12.8),
		&"minecraft:cooked_beef": Vector2(8.0, 12.8),
	}
	for id: StringName in expect:
		var d := Mc.items.get_def(id)
		assert_almost_eq(d.food.x, expect[id].x, 0.0001, String(id) + " 饥饿值")
		assert_almost_eq(d.food.y, expect[id].y, 0.0001, String(id) + " 饱和值")
	for n in ["porkchop", "cooked_porkchop", "beef", "cooked_beef"]:
		assert_not_null(load("res://packs/vanilla/textures/item/%s.png" % n), n + " 图标可 load")

func test_block_atlas_seam() -> void:
	assert_true(Mc.packs.load(DIR))
	var mat: ShaderMaterial = Mc.world.block_material
	var tex_v: Variant = mat.get_shader_parameter(&"atlas")
	assert_true(tex_v is Texture2D, "atlas 注入为 Texture2D")
	if tex_v is Texture2D:
		assert_eq((tex_v as Texture2D).get_width(), 512, "图集宽 512")
		assert_eq((tex_v as Texture2D).get_height(), 512, "图集高 512")
	assert_true(mat.has_meta(&"atlas_map"), "meta atlas_map 已写")
	var map: Dictionary = mat.get_meta(&"atlas_map", {})
	assert_true(map.has(&"minecraft:grass_block") or map.has("minecraft:grass_block"), "映射含草方块")
	var grass_v: Variant = map.get("minecraft:grass_block", {})
	assert_true(grass_v is Dictionary, "草映射为字典")
	if grass_v is Dictionary:
		var g: Dictionary = grass_v
		for slot in ["top", "side", "bottom"]:
			assert_true(g.has(slot), "草槽 %s 存在" % slot)
			var rect: Array = g.get(slot, [])
			assert_eq(rect.size(), 4, "草槽 %s 为 [u0,v0,u1,v1]" % slot)
			assert_almost_eq(float(rect[2]) - float(rect[0]), 1.0 / 32.0, 0.0001, "草槽 %s 宽 = 1 格" % slot)
	assert_eq(int(mat.get_meta(&"atlas_grid", 0)), 32, "atlas_grid = 32（512² 图集）")
	assert_true((map.get(&"_meta", {}) as Dictionary).has("grid"), "StringName 键可查 _meta（包内 get(&\"_meta\") 形态）")
	assert_true(mat.has_meta(&"tint_face"), "meta tint_face 已写")
	var tf: Dictionary = mat.get_meta(&"tint_face", {})
	assert_true(tf.has(&"minecraft:grass_block"), "tint_face 含草方块（StringName 键）")
	if tf.has(&"minecraft:grass_block"):
		assert_eq(tf[&"minecraft:grass_block"], PackedInt32Array([0, 0, 1, 0, 0, 0]), "草方块仅 +Y 面着 grass（grass_block.json up tintindex 0）")
	if tf.has(&"minecraft:oak_leaves"):
		assert_eq(tf[&"minecraft:oak_leaves"], PackedInt32Array([2, 2, 2, 2, 2, 2]), "橡树叶六面 foliage")
	if tf.has(&"minecraft:water"):
		assert_eq(tf[&"minecraft:water"], PackedInt32Array([3, 3, 3, 3, 3, 3]), "水六面 water")
	var tcv: Variant = mat.get_shader_parameter(&"tint_colors")
	assert_true(tcv is PackedColorArray and (tcv as PackedColorArray).size() == 8, "tint_colors 为 8 项 uniform")
	if tcv is PackedColorArray:
		var cols: PackedColorArray = tcv
		assert_almost_eq(cols[1].r, 145.0 / 255.0, 0.001, "plains 草色 r（0x91BD59）")
		assert_almost_eq(cols[1].g, 189.0 / 255.0, 0.001, "plains 草色 g")
		assert_almost_eq(cols[1].b, 89.0 / 255.0, 0.001, "plains 草色 b")
		assert_almost_eq(cols[2].r, 119.0 / 255.0, 0.001, "plains 叶色 r（0x77AB2F）")
		assert_almost_eq(cols[2].g, 171.0 / 255.0, 0.001, "plains 叶色 g")
		assert_almost_eq(cols[3].b, 228.0 / 255.0, 0.001, "plains 水色 b（0x3F76E4）")
	assert_eq(int(mat.get_shader_parameter(&"tint_count")), 4, "tint_count = 4（类号 1..3 有效）")
	var wa: Variant = mat.get_shader_parameter(&"water_anim")
	assert_true(wa is Vector4, "water_anim 已写")
	if wa is Vector4:
		var w: Vector4 = wa
		assert_almost_eq(w.x, 0.0, 0.0001, "首帧格 u")
		assert_almost_eq(w.y, 0.0, 0.0001, "首帧格 v")
		assert_almost_eq(w.z, 1.0 / 32.0, 0.0001, "格边长 = 1/grid")
		assert_almost_eq(w.w, 2.0, 0.0001, "帧布局 2 列")
	assert_almost_eq(float(mat.get_shader_parameter(&"water_frame")), 0.0, 0.0001, "开局帧 0")
	Mc.clock.tick.emit(2)
	assert_almost_eq(float(mat.get_shader_parameter(&"water_frame")), 1.0, 0.0001, "tick 2 → 帧 1")
	Mc.clock.tick.emit(3)
	assert_almost_eq(float(mat.get_shader_parameter(&"water_frame")), 1.0, 0.0001, "tick 3（非 frametime 倍数）→ 帧 1 不变")
	Mc.clock.tick.emit(4)
	assert_almost_eq(float(mat.get_shader_parameter(&"water_frame")), 2.0, 0.0001, "tick 4 → 帧 2")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(mat.has_meta(&"atlas_map"), "unload → meta atlas_map 摘除")
	assert_false(mat.has_meta(&"tint_face"), "unload → meta tint_face 摘除")
	assert_eq(int(mat.get_shader_parameter(&"tint_count")), 0, "unload → tint_count 归零（群系着色关闭）")
	assert_null(mat.get_shader_parameter(&"atlas"), "unload → atlas 置空（引擎 _begin 回落占位）")
	assert_eq(mat.get_shader_parameter(&"water_anim"), Vector4.ZERO, "unload → water_anim 复位（无水动画）")
	Mc.clock.tick.emit(6)
	assert_almost_eq(float(mat.get_shader_parameter(&"water_frame")), 0.0, 0.0001, "unload 后时钟不再驱动水帧")

func test_food_values_new_entries() -> void:
	assert_true(Mc.packs.load(DIR))
	var expect := {
		&"minecraft:golden_apple": Vector2(4.0, 9.6),
		&"minecraft:golden_carrot": Vector2(6.0, 14.4),
		&"minecraft:beetroot": Vector2(1.0, 1.2),
		&"minecraft:mutton": Vector2(2.0, 1.2),
	}
	for id: StringName in expect:
		var d := Mc.items.get_def(id)
		assert_almost_eq(d.food.x, expect[id].x, 0.001, String(id) + " 饥饿值")
		assert_almost_eq(d.food.y, expect[id].y, 0.001, String(id) + " 饱和值")

func test_food_values_corrected_entries() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_almost_eq(Mc.items.get_def(&"minecraft:cooked_chicken").food.y, 7.2, 0.001, "cooked_chicken 饱和值")
	assert_almost_eq(Mc.items.get_def(&"minecraft:spider_eye").food.y, 3.2, 0.001, "spider_eye 饱和值")

func test_tool_attack_table_matches_reference() -> void:
	assert_true(Mc.packs.load(DIR))
	var expect := {
		&"minecraft:wooden_pickaxe": Vector2(2.0, 1.2),
		&"minecraft:stone_pickaxe": Vector2(3.0, 1.2),
		&"minecraft:iron_pickaxe": Vector2(4.0, 1.2),
		&"minecraft:diamond_pickaxe": Vector2(5.0, 1.2),
		&"minecraft:wooden_axe": Vector2(7.0, 0.8),
		&"minecraft:stone_axe": Vector2(9.0, 0.9),
		&"minecraft:iron_axe": Vector2(9.0, 0.9),
		&"minecraft:diamond_axe": Vector2(9.0, 1.0),
		&"minecraft:wooden_shovel": Vector2(2.5, 1.0),
		&"minecraft:stone_shovel": Vector2(3.5, 1.0),
		&"minecraft:iron_shovel": Vector2(4.5, 1.0),
		&"minecraft:diamond_shovel": Vector2(5.5, 1.0),
		&"minecraft:wooden_sword": Vector2(4.0, 1.6),
		&"minecraft:stone_sword": Vector2(5.0, 1.6),
		&"minecraft:iron_sword": Vector2(6.0, 1.6),
		&"minecraft:diamond_sword": Vector2(7.0, 1.6),
		&"minecraft:wooden_hoe": Vector2(1.0, 1.0),
		&"minecraft:stone_hoe": Vector2(1.0, 2.0),
		&"minecraft:iron_hoe": Vector2(1.0, 3.0),
		&"minecraft:diamond_hoe": Vector2(1.0, 4.0),
	}
	assert_eq(expect.size(), 20, "20 把工具期望表")
	for id: StringName in expect:
		var t: Dictionary = Mc.items.get_def(id).tool
		assert_almost_eq(float(t.get("attack_damage", 0.0)), expect[id].x, 0.001, String(id) + " 攻击伤害")
		assert_almost_eq(float(t.get("attack_speed", 0.0)), expect[id].y, 0.001, String(id) + " 攻击速度")

func test_phantom_wool_item_removed() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_false(Mc.items.has(&"minecraft:wool"), "minecraft:wool 不再是物品（无译名、放不了、用不了）")
	assert_true(Mc.items.has(&"minecraft:seagrass"), "海草仍是物品：海龟掉落、繁殖食物")
	assert_eq(Mc.items.in_tag(&"mc:all_items").size(), 378, "注册物品 378 件")

const AUDIT_BLOCKS: Array[StringName] = [
	&"minecraft:bone_block", &"minecraft:emerald_block", &"minecraft:green_wool",
	&"minecraft:lapis_block", &"minecraft:light_gray_wool", &"minecraft:raw_copper_block",
	&"minecraft:raw_gold_block", &"minecraft:raw_iron_block", &"minecraft:red_mushroom",
	&"minecraft:brown_mushroom", &"minecraft:red_wool", &"minecraft:white_stained_glass",
	&"minecraft:yellow_stained_glass",
]
const AUDIT_ITEMS: Array[StringName] = [
	&"minecraft:brick", &"minecraft:clay", &"minecraft:gold_nugget", &"minecraft:green_dye",
	&"minecraft:iron_nugget", &"minecraft:light_gray_dye", &"minecraft:nether_brick",
	&"minecraft:red_dye", &"minecraft:white_dye", &"minecraft:yellow_dye",
]

func test_item_audit_batch_two_blocks_and_items_registered() -> void:
	assert_true(Mc.packs.load(DIR))
	for id in AUDIT_BLOCKS:
		assert_true(Mc.blocks.has(id), String(id) + " 已注册为方块")
		assert_true(Mc.items.has(id), String(id) + " 有对应物品")
		assert_eq(String(Mc.items.get_def(id).place_block), String(id), String(id) + " 物品能放成方块")
	for id in AUDIT_BLOCKS + AUDIT_ITEMS:
		assert_true(Mc.items.has(id), String(id) + " 已注册为物品")
		assert_not_null(Mc.items.get_def(id).icon, String(id) + " 有图标")
	assert_eq(String(Mc.items.get_def(&"minecraft:brick").place_block), "", "红砖是纯物品，放不了")
	assert_eq(String(Mc.blocks.get_def(&"minecraft:red_mushroom").render_kind), "cross", "蘑菇按十字渲染")
	assert_eq(String(Mc.blocks.get_def(&"minecraft:brown_mushroom").support), "floor", "蘑菇要长在方块上")
	assert_eq(String(Mc.blocks.get_def(&"minecraft:red_mushroom").hitbox), "none", "蘑菇没有碰撞箱")
	assert_eq(int(Mc.blocks.get_def(&"minecraft:white_stained_glass").light_opacity), 0, "染色玻璃透光")
	assert_eq(int(Mc.blocks.get_def(&"minecraft:lapis_block").light_opacity), 15, "青金石块不透光")
	for id in [&"minecraft:green_wool", &"minecraft:light_gray_wool", &"minecraft:red_wool"]:
		assert_true(Mc.blocks.get_def(id).tags.has(&"minecraft:wool"), String(id) + " 带 wool 标签")
		assert_eq(String(Mc.blocks.get_def(id).sound_group), "wool", String(id) + " 羊毛音效")
	for id in [&"minecraft:white_stained_glass", &"minecraft:yellow_stained_glass"]:
		assert_eq(String(Mc.blocks.get_def(id).sound_group), "glass", String(id) + " 玻璃音效")
	assert_almost_eq(float(Mc.blocks.get_def(&"minecraft:bone_block").hardness), 2.0, 0.001, "骨块硬度 2")
	assert_almost_eq(float(Mc.blocks.get_def(&"minecraft:clay").hardness), 0.6, 0.001, "黏土硬度 0.6")
	assert_eq(int(Mc.items.get_def(&"minecraft:brick").max_stack), 64, "红砖可堆叠 64")
	assert_eq(int(Mc.items.get_def(&"minecraft:lapis_block").max_stack), 64, "青金石块可堆叠 64")

func test_all_item_icons_loaded_and_short() -> void:
	assert_true(Mc.packs.load(DIR))
	var ids := Mc.items.in_tag(&"mc:all_items")
	var null_icons: Array[String] = []
	var tall_icons: Array[String] = []
	for id: StringName in ids:
		var icon: Texture2D = Mc.items.get_def(id).icon
		if icon == null:
			null_icons.append(String(id))
		elif icon.get_height() > 16:
			tall_icons.append("%s=%d" % [String(id), icon.get_height()])
	assert_true(null_icons.is_empty(), "全部注册物品图标已加载：" + ", ".join(null_icons))
	assert_true(tall_icons.is_empty(), "全部注册物品图标高 <= 16：" + ", ".join(tall_icons))
