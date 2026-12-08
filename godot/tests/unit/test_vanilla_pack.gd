## test_vanilla_pack.gd — test
## 职责：VanillaPack 全链验收（票 W2-01 验收 3 / A8）：JSON 表加载 → 方块/物品计数 →
##   硬度 / 标签 / 光照 / 火箱 / 水 / 工具补数 → rule 钩子 → unload 回滚回缺省
## interface: test_*（GUT）；after_each 卸包回滚全局
## 依赖: 门面 Mc（packs/blocks/items/hooks）、GUT；白盒 internal/{section,streamer}（票 R2-04 cull_self 三态表）
## 可测性: headless GUT（godot-headless.test.js 包装）
extends GutTest

const _Section := preload("res://mc_engine/internal/section.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const DIR := "res://packs/vanilla"
# 票契约 2 方块子集（45）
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
# 票契约 3 物品子集（31）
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


# 票 R2-04：cull_self 旗标住包数据 —— oak_leaves=false（Java 精致树叶叶|叶不剔），其余缺省 true；
# 引擎 _pal_table("opaque") 对叶子写 2（分层实心）、石仍 1、水 0；solid 叶仍 1（solid 顶点流不变）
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
	# 白盒：独立 Streamer 实例（不依赖世界是否已启动），只借 _pal_table / _section_solid 纯派生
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


# 票 W4-05 契约 ⑤：生成器随包注册 / 卸载回滚 round-trip（白盒 _generators 计数；
# 进程内他票夹具可能留有会话外生成器 → 以载入前基线数做 delta 断言）
func test_generators_pack_owned_roundtrip() -> void:
	var base := Mc.world._generators.size()
	assert_true(Mc.packs.load(DIR))
	assert_eq(Mc.world._generators.size(), base + 4, "load(vanilla) → 生成器随包注册 4 个")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_eq(Mc.world._generators.size(), base, "unload → 生成器随包回滚（回到基线）")
	assert_true(Mc.packs.load(DIR))
	assert_eq(Mc.world._generators.size(), base + 4, "再 load → 4（round-trip）")


# 票 W6-01 验收 2：6 条食物 food 逐条相等（V#26 表值）+ 4 张新图标可 load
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


# 票 R2-02 ②：方块图集经 block_material 材质缝注入 —— atlas = 256×256 烘焙图（非占位）、meta atlas_map 含
# 草三槽 / grid 16、tint_color 为平原草色；unload → atlas 置空 + meta 摘除
func test_block_atlas_seam() -> void:
	assert_true(Mc.packs.load(DIR))
	var mat: ShaderMaterial = Mc.world.block_material
	var tex_v: Variant = mat.get_shader_parameter(&"atlas")
	assert_true(tex_v is Texture2D, "atlas 注入为 Texture2D")
	if tex_v is Texture2D:
		assert_eq((tex_v as Texture2D).get_width(), 256, "图集宽 256")
		assert_eq((tex_v as Texture2D).get_height(), 256, "图集高 256")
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
			assert_almost_eq(float(rect[2]) - float(rect[0]), 1.0 / 16.0, 0.0001, "草槽 %s 宽 = 1 格" % slot)
	assert_eq(int(mat.get_meta(&"atlas_grid", 0)), 16, "atlas_grid = 16")
	assert_true((map.get(&"_meta", {}) as Dictionary).has("grid"), "StringName 键可查 _meta（包内 get(&\"_meta\") 形态）")
	var tint: Variant = mat.get_shader_parameter(&"tint_color")
	assert_true(tint is Color, "tint_color 已写")
	if tint is Color:
		assert_almost_eq((tint as Color).r, 145.0 / 255.0, 0.001, "草色 r")
		assert_almost_eq((tint as Color).g, 189.0 / 255.0, 0.001, "草色 g")
		assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(mat.has_meta(&"atlas_map"), "unload → meta atlas_map 摘除")
	assert_null(mat.get_shader_parameter(&"atlas"), "unload → atlas 置空（引擎 _begin 回落占位）")
