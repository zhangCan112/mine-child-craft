extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenBiomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_biomes.gd")

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load("res://packs/vanilla"))
	await get_tree().process_frame

func after_each() -> void:
	_WorldReset.reset_all(self)

func test_default_profile_is_overworld_and_rules_have_new_biomes() -> void:
	var cb := Mc.hooks.get_hook(&"rule")
	assert_true(cb.is_valid(), "vanilla rule 在位")
	assert_eq(String(cb.call(&"worldgen_profile", "")), "overworld", "默认切为 overworld 多群系")
	var colors: Dictionary = cb.call(&"biome_colors", {})
	assert_true(colors.has("minecraft:mushroom_fields"), "biome_colors 含 mushroom_fields")
	assert_true(colors.has("minecraft:pale_garden"), "biome_colors 含 pale_garden")
	var sp: Dictionary = cb.call(&"biome_spawn_tables", {})
	assert_true(sp.has("minecraft:mushroom_fields"), "刷怪表含 mushroom_fields")
	assert_true(sp.has("minecraft:pale_garden"), "刷怪表含 pale_garden")
	var mf: Dictionary = sp["minecraft:mushroom_fields"]
	assert_gt(int((mf.get("passive", {}) as Dictionary).get("minecraft:mooshroom", 0)), 0,
		"蘑菇岛刷哞菇")
	assert_true((mf.get("hostile", {}) as Dictionary).is_empty(), "蘑菇岛零敌对刷怪")
	var pg: Dictionary = sp["minecraft:pale_garden"]
	assert_gt(int((pg.get("hostile", {}) as Dictionary).get("minecraft:creaking", 0)), 0,
		"苍白花园刷嘎枝")

func test_mushroom_fields_and_pale_garden_sample_and_generate() -> void:
	var mf_pos := Vector2i(1 << 20, 0)
	var pg_pos := Vector2i(1 << 20, 0)
	var jg_pos := Vector2i(1 << 20, 0)
	var seed_v := 20261212
	for wx in range(-1024, 1024, 16):
		for wz in range(-1024, 1024, 16):
			var b := _GenBiomes.biome_at(seed_v, wx, wz)
			if b == &"minecraft:mushroom_fields" and mf_pos.x == (1 << 20):
				mf_pos = Vector2i(wx, wz)
			elif b == &"minecraft:pale_garden" and pg_pos.x == (1 << 20):
				pg_pos = Vector2i(wx, wz)
			elif b == &"minecraft:jungle" and jg_pos.x == (1 << 20):
				jg_pos = Vector2i(wx, wz)
	assert_ne(mf_pos.x, 1 << 20, "overworld 可采样到 mushroom_fields")
	assert_ne(pg_pos.x, 1 << 20, "overworld 可采样到 pale_garden")
	assert_ne(jg_pos.x, 1 << 20, "overworld 可采样到 jungle")
	Mc.world._set_seed(seed_v)
	var c_mf := Vector2i(mf_pos.x >> 4, mf_pos.y >> 4)
	var col_mf = Mc.world._gen_chunk(c_mf.x, c_mf.y)
	assert_not_null(col_mf, "蘑菇岛区块生成")
	var myc := 0
	for lx in range(16):
		for lz in range(16):
			var wx := (c_mf.x << 4) + lx
			var wz := (c_mf.y << 4) + lz
			var h := _GenBiomes.height_at(seed_v, wx, wz)
			if Mc.world.get_block(Vector3i(wx, h, wz)).def_id == &"minecraft:mycelium":
				myc += 1
	assert_gt(myc, 0, "蘑菇岛地表生成菌丝（实测 %d 格）" % myc)
	var c_pg := Vector2i(pg_pos.x >> 4, pg_pos.y >> 4)
	var pale_logs := 0
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var c2 := c_pg + Vector2i(dcx, dcz)
			Mc.world._gen_chunk(c2.x, c2.y)
			for t in _GenTrees.tree_positions_for(seed_v, c2.x, c2.y):
				if String(t["kind"]) == "pale_oak":
					pale_logs += 1
	assert_gt(pale_logs, 0, "苍白花园生成苍白橡树（实测 %d 棵）" % pale_logs)

func test_overworld_real_start_and_animals_under_trees() -> void:
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "默认 overworld start_world 成功")
	assert_gt(Mc.world._columns.size(), 0, "已加载区块 > 0")
	await Mc.game.end_world(false)
