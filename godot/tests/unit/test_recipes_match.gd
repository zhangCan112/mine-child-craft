extends GutTest

const VANILLA := "res://packs/vanilla"

const P := &"minecraft:oak_planks"
const S := &"minecraft:stick"
const C := &"minecraft:cobblestone"
const K := &"minecraft:coal"
const W := &"minecraft:wheat"

const DAY1 := [
	["L", &"minecraft:oak_planks", 4, true],
	["P|P", &"minecraft:stick", 4, false],
	["PP|PP", &"minecraft:crafting_table", 1, false],
	["PPP|.S.|.S.", &"minecraft:wooden_pickaxe", 1, false],
	["CCC|.S.|.S.", &"minecraft:stone_pickaxe", 1, false],
	["PP|PS|.S", &"minecraft:wooden_axe", 1, false],
	["CC|CS|.S", &"minecraft:stone_axe", 1, false],
	["P|S|S", &"minecraft:wooden_shovel", 1, false],
	["C|S|S", &"minecraft:stone_shovel", 1, false],
	["P|P|S", &"minecraft:wooden_sword", 1, false],
	["C|C|S", &"minecraft:stone_sword", 1, false],
	["CCC|C.C|CCC", &"minecraft:furnace", 1, false],
	["K|S", &"minecraft:torch", 4, false],
	["PPP|P.P|PPP", &"minecraft:chest", 1, false],
	["WWW", &"minecraft:bread", 1, false],
]

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	Mc.recipes._rollback(&"_test_w304")
	Mc.items._rollback(&"_test_w304")
	Mc.packs.unload(&"vanilla")

func _grid(pattern: String, width := 3, override := {}) -> Array[McStack]:
	var chars := {
		"P": P, "S": S, "C": C, "K": K, "W": W,
		"L": &"minecraft:oak_log",
	}
	for k in override:
		chars[k] = override[k]
	var rows := pattern.split("|")
	var grid: Array[McStack] = []
	for r in width:
		for c in width:
			var st := McStack.new()
			if r < rows.size() and c < rows[r].length():
				var ch := rows[r][c]
				if ch != ".":
					st = Mc.items.stack(chars[ch], 1)
			grid.append(st)
	return grid

func _match(pattern: String, width := 3, override := {}) -> McRecipe:
	return Mc.recipes.match(_grid(pattern, width, override), width)

func test_day1_15_recipes() -> void:
	for row: Array in DAY1:
		var recipe := _match(String(row[0]))
		assert_ne(recipe, null, "命中：%s" % String(row[0]))
		if recipe != null:
			assert_eq(recipe.result_id, row[1], "产物：%s" % String(row[0]))
			assert_eq(recipe.result_count, row[2], "数量：%s" % String(row[0]))

func test_planks_shapeless_tag() -> void:
	var recipe := _match("L")
	assert_ne(recipe, null, "单格原木命中")
	if recipe != null:
		assert_eq(recipe.kind, &"CRAFT_SHAPELESS", "无序 kind")
		assert_eq(recipe.ingredients[0], &"#minecraft:oak_logs", "ingredients = #oak_logs")
	var recipe2 := _match("L", 3, {"L": &"minecraft:spruce_log"})
	assert_ne(recipe2, null, "标签成员可换")

func test_axe_mirror() -> void:
	var recipe := Mc.recipes.match(_grid("PP|SP|S.", 3), 3)
	assert_ne(recipe, null, "镜像木斧命中")
	if recipe != null:
		assert_eq(recipe.result_id, &"minecraft:wooden_axe", "镜像产物 wooden_axe")

func test_torch_alt_fuel() -> void:
	var recipe := _match(".K|.S|..")
	assert_ne(recipe, null, "火把（offset 1,0）")
	if recipe != null:
		assert_eq(recipe.result_id, &"minecraft:torch", "产物 torch")
		assert_eq(recipe.result_count, 4, "火把 ×4")
	var recipe2 := Mc.recipes.match(_grid("K|S", 2), 2)
	assert_ne(recipe2, null, "火把 2×2")
	var recipe3 := _match("K|S|..", 3, {"K": &"minecraft:charcoal"})
	assert_ne(recipe3, null, "木炭同样命中（合成标签）")

func test_tag_lookup() -> void:
	assert_true(Mc.items.in_tag(&"minecraft:planks").has(&"minecraft:oak_planks"),
		"in_tag(minecraft:planks) 含 oak_planks")
	assert_true(Mc.items.in_tag(&"minecraft:stone_crafting_materials").has(C),
		"in_tag 含 cobblestone（熔炉键）")

func test_pickaxe_not_in_2x2() -> void:
	var grid: Array[McStack] = [
		Mc.items.stack(P, 1), Mc.items.stack(P, 1),
		Mc.items.stack(S, 1), McStack.new(),
	]
	assert_eq(Mc.recipes.match(grid, 2), null, "2×2 木镐残形 → null")

func test_fuel_by_tag_and_item() -> void:
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:coal"), 1600, "煤 1600 刻")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:spruce_planks"), 300, "云杉木板 300 刻（#planks）")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:birch_log"), 300, "白桦原木 300 刻（#logs_that_burn）")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:birch_slab"), 150, "木台阶 150 刻（#wooden_slabs）")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:oak_door"), 200, "木门 200 刻（#wooden_doors）")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:yellow_wool"), 100, "羊毛 100 刻（#wool）")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:wooden_pickaxe"), 200, "木镐 200 刻")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:blaze_rod"), 2400, "烈焰棒 2400 刻")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:bamboo"), 50, "竹子 50 刻")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:blaze_powder"), 0, "烈焰粉不是熔炉燃料")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:stone"), 0, "石头不是燃料")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:iron_pickaxe"), 0, "铁镐不是燃料")

func test_negatives() -> void:
	var empty: Array[McStack] = []
	for i in 9:
		empty.append(McStack.new())
	assert_eq(Mc.recipes.match(empty, 3), null, "空 grid → null")
	assert_eq(_match("PPP|.S.|..."), null, "木镐少一棍 → null")
	assert_eq(_match("CCC|.S.|.S.", 3, {"C": &"minecraft:dirt"}), null,
		"cobblestone 换 dirt → null")

func test_shaped_before_shapeless() -> void:
	Mc.packs._loading_id = &"_test_w304"
	Mc.items._begin_pack(&"_test_w304")
	for item_id: StringName in [&"_test_shapeless", &"_test_shaped"]:
		var idef := McItemDef.new()
		idef.id = item_id
		Mc.items.register(idef)
	Mc.items._end_pack()
	Mc.packs._loading_id = &""
	Mc.recipes._loading_id = &"_test_w304"
	var shapeless := McRecipe.new()
	shapeless.kind = &"CRAFT_SHAPELESS"
	shapeless.ingredients = [StringName(P), StringName(S)]
	shapeless.result_id = &"_test_shapeless"
	var shaped := McRecipe.new()
	shaped.kind = &"CRAFT_SHAPED"
	shaped.pattern = PackedStringArray(["P", "S"])
	shaped.key = {"P": String(P), "S": String(S)}
	shaped.result_id = &"_test_shaped"
	Mc.recipes.register(shapeless)
	Mc.recipes.register(shaped)
	Mc.recipes._loading_id = &""
	var recipe := _match("P|S|..")
	assert_ne(recipe, null, "同 grid 命中")
	if recipe != null:
		assert_eq(recipe.result_id, &"_test_shaped", "shaped 先于 shapeless")
	Mc.recipes._rollback(&"_test_w304")
	Mc.items._rollback(&"_test_w304")
	assert_eq(_match("P|S|..", 3, {"P": P, "S": S}), null, "回滚后测试配方不再命中")
