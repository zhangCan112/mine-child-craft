extends GutTest

const VANILLA := "res://packs/vanilla"

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	Mc.packs.unload(&"vanilla")

func _members(spec: String) -> Array:
	if spec.begins_with("#"):
		return Mc.items.in_tag(StringName(spec.substr(1)))
	if spec == "":
		return []
	return [StringName(spec)]

func _first(spec: String) -> StringName:
	var m := _members(spec)
	return m[0] if m.size() > 0 else &""

func _blank(width: int) -> Array[McStack]:
	var grid: Array[McStack] = []
	for i in width * width:
		grid.append(McStack.new())
	return grid

func _shaped_grid(rows: PackedStringArray, key: Dictionary, width: int, chooser: Callable) -> Array[McStack]:
	var grid := _blank(width)
	for r in rows.size():
		for c in rows[r].length():
			var ch := rows[r][c]
			if ch == "." or ch == " ":
				continue
			var id: StringName = chooser.call(String(key.get(ch, "")))
			if id != &"":
				grid[r * width + c] = Mc.items.stack(id, 1)
	return grid

func _shapeless_grid(ingredients: Array[StringName], width: int, chooser: Callable,
		reverse := false, corner := false) -> Array[McStack]:
	var grid := _blank(width)
	var n := ingredients.size()
	for i in n:
		var idx := n - 1 - i if reverse else i
		var id: StringName = chooser.call(String(ingredients[idx]))
		if corner:
			grid[(n - 1 - i) / width * width + width - 1 - ((n - 1 - i) % width)] = Mc.items.stack(id, 1)
		else:
			grid[i] = Mc.items.stack(id, 1)
	return grid

func _note(problems: Array, recipe: McRecipe, hit: McRecipe, label: String) -> void:
	if hit == null or hit.result_id != recipe.result_id:
		problems.append("%s（%s）命中 %s" % [String(recipe.result_id), label,
			String(hit.result_id) if hit != null else "空"])

func test_every_shaped_recipe_matches_its_own_ingredients() -> void:
	var problems: Array = []
	var n := 0
	for recipe: McRecipe in Mc.recipes._recipes:
		if recipe.kind != &"CRAFT_SHAPED":
			continue
		n += 1
		var rows: PackedStringArray = Mc.recipes._trim(Mc.recipes._rows(recipe.pattern))
		_note(problems, recipe, Mc.recipes.match(_shaped_grid(rows, recipe.key, 3, _first), 3), "3×3")
		var mirrored: PackedStringArray = Mc.recipes._mirror(rows)
		_note(problems, recipe,
			Mc.recipes.match(_shaped_grid(mirrored, recipe.key, 3, _first), 3), "镜像")
		if rows.size() <= 2 and rows[0].length() <= 2:
			_note(problems, recipe, Mc.recipes.match(_shaped_grid(rows, recipe.key, 2, _first), 2), "2×2")
		for ch in recipe.key:
			var spec := String(recipe.key[ch])
			if not spec.begins_with("#"):
				continue
			for member: StringName in _members(spec):
				if not Mc.items.has(member):
					continue
				var chooser := func(s: String) -> StringName:
					return member if s == spec else _first(s)
				_note(problems, recipe,
					Mc.recipes.match(_shaped_grid(rows, recipe.key, 3, chooser), 3),
					"标签成员 %s" % String(member))
	assert_eq(problems, [], "每条有形配方用自己的材料摆格都命中自己")
	assert_eq(n, 189, "有形配方条数")

func test_every_shapeless_recipe_matches_its_own_ingredients() -> void:
	var problems: Array = []
	var n := 0
	for recipe: McRecipe in Mc.recipes._recipes:
		if recipe.kind != &"CRAFT_SHAPELESS":
			continue
		n += 1
		var ings: Array[StringName] = recipe.ingredients
		_note(problems, recipe, Mc.recipes.match(_shapeless_grid(ings, 3, _first), 3), "顺序")
		var w := 2 if ings.size() <= 4 else 3
		_note(problems, recipe, Mc.recipes.match(_shapeless_grid(ings, w, _first, true), w), "逆序")
		_note(problems, recipe, Mc.recipes.match(_shapeless_grid(ings, w, _first, false, true), w), "贴角")
		for i in ings.size():
			var spec := String(ings[i])
			if not spec.begins_with("#"):
				continue
			for member: StringName in _members(spec):
				if not Mc.items.has(member):
					continue
				var alt := ings.duplicate()
				alt[i] = member
				_note(problems, recipe, Mc.recipes.match(_shapeless_grid(alt, 3, _first), 3),
					"标签成员 %s" % String(member))
	assert_eq(problems, [], "每条无形配方用自己的材料摆格都命中自己")
	assert_eq(n, 72, "无形配方条数")

func _specs(recipe: McRecipe) -> Array:
	match recipe.kind:
		&"CRAFT_SHAPED":
			return recipe.key.values()
		&"CRAFT_SHAPELESS":
			return recipe.ingredients
		_:
			return [recipe.input] if String(recipe.input) != "" else []

func test_no_recipe_needs_an_unregistered_ingredient() -> void:
	var dead: Array = []
	for recipe: McRecipe in Mc.recipes._recipes:
		for spec_v in _specs(recipe):
			var spec := String(spec_v)
			var live := false
			for member in _members(spec):
				if Mc.items.has(member):
					live = true
					break
			if not live:
				dead.append("%s ← %s" % [String(recipe.result_id), spec])
	assert_eq(dead, [], "每条配方的材料都是已注册物品，标签里至少有一件已注册")

func test_items_that_had_no_live_recipe_now_have_one() -> void:
	var want: Array[StringName] = [
		&"minecraft:bone_block", &"minecraft:bricks", &"minecraft:clay", &"minecraft:emerald_block",
		&"minecraft:emerald", &"minecraft:gold_ingot", &"minecraft:gold_nugget", &"minecraft:green_dye",
		&"minecraft:green_wool", &"minecraft:iron_ingot", &"minecraft:iron_nugget",
		&"minecraft:lapis_block", &"minecraft:lapis_lazuli", &"minecraft:light_gray_dye",
		&"minecraft:light_gray_wool", &"minecraft:nether_brick", &"minecraft:nether_bricks",
		&"minecraft:raw_copper", &"minecraft:raw_copper_block", &"minecraft:raw_gold",
		&"minecraft:raw_gold_block", &"minecraft:raw_iron", &"minecraft:raw_iron_block",
		&"minecraft:red_bed", &"minecraft:red_carpet", &"minecraft:red_dye", &"minecraft:red_wool",
		&"minecraft:terracotta", &"minecraft:white_bed", &"minecraft:white_carpet",
		&"minecraft:white_dye", &"minecraft:white_stained_glass", &"minecraft:white_stained_glass_pane",
		&"minecraft:yellow_bed", &"minecraft:yellow_carpet", &"minecraft:yellow_dye",
		&"minecraft:yellow_stained_glass", &"minecraft:yellow_stained_glass_pane",
		&"minecraft:mushroom_stew", &"minecraft:fermented_spider_eye",
	]
	var missing: Array[String] = []
	for id in want:
		var live := 0
		for recipe: McRecipe in Mc.recipes._recipes:
			if recipe.result_id == id and recipe.kind != &"FUEL":
				live += 1
		if live == 0:
			missing.append(String(id))
	assert_eq(missing, [], "这些物品各有一条活配方")

func test_every_smelt_and_fuel_input_resolves() -> void:
	var problems: Array = []
	for recipe: McRecipe in Mc.recipes._recipes:
		if recipe.kind == &"SMELT":
			for member in _members(String(recipe.input)):
				if not Mc.items.has(member):
					continue
				var hit := Mc.recipes.smelt_result(member)
				if hit == null or hit.result_id != recipe.result_id:
					problems.append("熔炼 %s 命中 %s" % [String(member),
						String(hit.result_id) if hit != null else "空"])
		elif recipe.kind == &"FUEL":
			for member in _members(String(recipe.input)):
				if not Mc.items.has(member):
					continue
				var ticks := Mc.recipes.fuel_ticks(member)
				if ticks <= 0:
					problems.append("燃料 %s 不燃" % String(member))
	assert_eq(problems, [], "每条熔炼配方的输入都能烧出它，每个燃料标签成员都能燃")
	assert_gt(Mc.recipes.fuel_ticks(&"minecraft:coal"), 0, "煤仍可燃")
	assert_eq(Mc.recipes.fuel_ticks(&"minecraft:stone"), 0, "石头不可燃")

func test_result_count_never_exceeds_stack_limit() -> void:
	var problems: Array = []
	for recipe: McRecipe in Mc.recipes._recipes:
		if recipe.kind == &"FUEL" or not Mc.items.has(recipe.result_id):
			continue
		var limit := (Mc.items.get_def(recipe.result_id) as McItemDef).max_stack
		if recipe.result_count < 1 or recipe.result_count > limit:
			problems.append("%s ×%d（上限 %d）" % [String(recipe.result_id), recipe.result_count, limit])
	assert_eq(problems, [], "配方产物数量在 1 到堆叠上限之间")
