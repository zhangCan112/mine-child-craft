## mc_recipes.gd — public
## 职责：配方注册表（Mc.recipes）；CRAFT_SHAPED（平移 + 水平镜像 + # 标签键）/ CRAFT_SHAPELESS
##   （多重集回溯）/ SMELT / FUEL；候选序 shaped 先、各按注册序（票 W3-04 契约 1）
## interface: register / match / smelt_result / fuel_ticks（engine-api §3.2；smelt/fuel W5–6）
## 依赖: Mc（门面）、McRecipe / McStack、Mc.items.in_tag、McPacks._loading_id（登记归属）
## 可测性: 零 SceneTree；GUT tests/unit/test_recipes_match.gd
class_name McRecipes
extends Node

var _recipes: Array[McRecipe] = []
var _owner: Dictionary = {}
var _loading_id: StringName = &""
# W5 审查 §3：smelt / fuel 查表记忆（input_id → McRecipe | false 无 / burn_ticks）——熔炉每刻 2 次 smelt_result
# 原每次线性扫全部 ~1370 配方；register / _rollback / _begin_pack 清空（标签成员随包装卸变化时不吃旧值）
var _smelt_cache: Dictionary = {}
var _fuel_cache: Dictionary = {}


func register(recipe: McRecipe) -> void:
	if _loading_id == &"":
		push_error("McRecipes.register 仅限包 _setup 期")
		return
	if recipe == null:
		push_error("McRecipes.register：recipe 为空，忽略")
		return
	# 票 W5-03 契约 1：FUEL 无产物（result_id 可空）；其余 kind 仍须有 result_id
	if recipe.kind != &"FUEL" and recipe.result_id == &"":
		push_error("McRecipes.register：result_id 为空，忽略")
		return
	if recipe.kind != &"CRAFT_SHAPED" and recipe.kind != &"CRAFT_SHAPELESS" \
			and recipe.kind != &"SMELT" and recipe.kind != &"FUEL":
		push_error("McRecipes.register：未知 kind %s，忽略" % recipe.kind)
		return
	# S8：注册期校验，别等 match 时无声失败
	if recipe.kind == &"CRAFT_SHAPED":
		var rows := _rows(recipe.pattern)
		if rows.is_empty():
			push_error("McRecipes.register：CRAFT_SHAPED pattern 为空，忽略")
			return
		for row in rows:
			if row.length() != rows[0].length():
				push_error("McRecipes.register：pattern 行宽不一致，忽略")
				return
		for row in rows:
			for ch in row:
				if ch != "." and ch != " " and not recipe.key.has(ch):
					push_error("McRecipes.register：key 缺少 pattern 键「%s」，忽略" % ch)
					return
		for k in recipe.key:
			if not (String(recipe.key[k]) != "" and recipe.key[k] is String):
				push_error("McRecipes.register：key「%s」值须为 String，忽略" % k)
				return
	elif recipe.kind == &"CRAFT_SHAPELESS" and recipe.ingredients.is_empty():
		push_error("McRecipes.register：CRAFT_SHAPELESS ingredients 为空，忽略")
		return
	elif recipe.kind == &"SMELT" and recipe.cook_ticks <= 0:
		push_error("McRecipes.register：SMELT cook_ticks 须 > 0，忽略")
		return
	elif recipe.kind == &"FUEL" and (recipe.input == &"" or recipe.burn_ticks <= 0):
		push_error("McRecipes.register：FUEL input 非空且 burn_ticks 须 > 0，忽略")
		return
	_recipes.append(recipe)
	_owner[recipe] = _loading_id
	_smelt_cache.clear()  # 新配方可能改变某 input 的首个命中
	_fuel_cache.clear()


func match(grid: Array[McStack], width: int) -> McRecipe:
	# W3-04：CRAFT_SHAPED（含平移 + 水平镜像 + 标签键）先于 CRAFT_SHAPELESS（多重集回溯），
	# 各按注册序，首个命中返回；grid 行主序，height = grid.size() / width；宽限 2 / 3
	if width != 2 and width != 3:
		return null
	if grid.size() == 0 or grid.size() % width != 0:
		return null
	var height := grid.size() / width
	var min_r := height
	var max_r := -1
	var min_c := width
	var max_c := -1
	for r in height:
		for c in width:
			if not _cell(grid, width, r, c).is_empty():
				min_r = mini(min_r, r)
				max_r = maxi(max_r, r)
				min_c = mini(min_c, c)
				max_c = maxi(max_c, c)
	if max_r < 0:
		return null
	var box_h := max_r - min_r + 1
	var box_w := max_c - min_c + 1
	# 候选序两遍扫：先全量 CRAFT_SHAPED（注册序），再全量 CRAFT_SHAPELESS——
	# 单循环会在 shapeless 先注册时抢先返回，破坏 "shaped 先" 优先级
	for recipe in _recipes:
		if recipe.kind != &"CRAFT_SHAPED":
			continue
		# R2：裁掉 pattern 自身全空的首尾行/列后再比对（API 例 [".S.",".S."] 须可匹配）
		var rows := _trim(_rows(recipe.pattern))
		if rows.is_empty() or not _uniform(rows):
			continue
		# 尺寸须恰好等于非空包围盒（有序含平移）
		if rows.size() != box_h or rows[0].length() != box_w:
			continue
		# 含镜像：原样试一次，每行水平翻转再试一次，首个命中返回
		var flipped := _mirror(rows)
		if _fits(grid, width, min_r, min_c, rows, recipe.key) \
				or _fits(grid, width, min_r, min_c, flipped, recipe.key):
			return recipe
	for recipe in _recipes:
		if recipe.kind == &"CRAFT_SHAPELESS" and _shapeless_ok(grid, recipe.ingredients):
			return recipe
	return null


func smelt_result(input_id: StringName) -> McRecipe:
	# 票 W5-03 契约 1：注册序首个 SMELT 且 input 匹配（id 等值，或 "#tag" 经 in_tag 命中——
	# jar 烘焙的木炭等配方输入是标签）；无 → null。W5 审查 §3：按 input_id 记忆查询结果（熔炉每刻热路径）
	if _smelt_cache.has(input_id):
		var hit: Variant = _smelt_cache[input_id]
		return hit if hit is McRecipe else null
	var found: McRecipe = null
	for recipe in _recipes:
		if recipe.kind != &"SMELT":
			continue
		var input := String(recipe.input)
		if input == String(input_id):
			found = recipe
			break
		if input.begins_with("#") and Mc.items.in_tag(StringName(input.substr(1))).has(input_id):
			found = recipe
			break
	_smelt_cache[input_id] = found if found != null else false
	return found


func fuel_ticks(item_id: StringName) -> int:
	# 票 W5-03 契约 1：注册序首个 FUEL 的 burn_ticks；无 → 0（W5 审查 §3：按 item_id 记忆）
	if _fuel_cache.has(item_id):
		return int(_fuel_cache[item_id])
	var ticks := 0
	for recipe in _recipes:
		if recipe.kind == &"FUEL" and recipe.input == item_id:
			ticks = recipe.burn_ticks
			break
	_fuel_cache[item_id] = ticks
	return ticks


func _begin_pack(id: StringName) -> void:
	_loading_id = id
	_smelt_cache.clear()
	_fuel_cache.clear()


func _end_pack() -> void:
	_loading_id = &""


func _rollback(id: StringName) -> void:
	var kept: Array[McRecipe] = []
	for recipe in _recipes:
		if _owner.get(recipe) != id:
			kept.append(recipe)
		else:
			_owner.erase(recipe)
	_recipes = kept
	_smelt_cache.clear()
	_fuel_cache.clear()


func _cell(grid: Array[McStack], width: int, r: int, c: int) -> McStack:
	var st := grid[r * width + c]
	if st == null:
		return McStack.new()
	return st


func _rows(pattern: PackedStringArray) -> PackedStringArray:
	var out := PackedStringArray()
	for row in pattern:
		out.append(String(row))
	return out


# R2：裁掉全空（. / 空格）的首尾行与列
func _trim(rows: PackedStringArray) -> PackedStringArray:
	var r0 := 0
	var r1 := rows.size() - 1
	while r0 <= r1 and _blank_row(rows[r0]):
		r0 += 1
	while r1 >= r0 and _blank_row(rows[r1]):
		r1 -= 1
	if r0 > r1:
		return PackedStringArray()
	var c0 := rows[0].length()
	var c1 := -1
	for i in range(r0, r1 + 1):
		var row := rows[i]
		for c in row.length():
			if row[c] != "." and row[c] != " ":
				c0 = mini(c0, c)
				c1 = maxi(c1, c)
	if c1 < 0:
		return PackedStringArray()
	var out := PackedStringArray()
	for i in range(r0, r1 + 1):
		out.append(rows[i].substr(c0, c1 - c0 + 1))
	return out


func _blank_row(row: String) -> bool:
	for ch in row:
		if ch != "." and ch != " ":
			return false
	return true


func _uniform(rows: PackedStringArray) -> bool:
	if rows.size() == 0:
		return false
	var w := rows[0].length()
	if w == 0:
		return false
	for row in rows:
		if row.length() != w:
			return false
	return true


func _mirror(rows: PackedStringArray) -> PackedStringArray:
	var out := PackedStringArray()
	for row in rows:
		out.append(row.reverse())
	return out


func _fits(grid: Array[McStack], width: int, min_r: int, min_c: int,
		rows: PackedStringArray, key: Dictionary) -> bool:
	# 逐格比对：pattern 空位（. / 空格）须空格；键经 _cell_ok（物品等值 / # 标签）
	for r in rows.size():
		for c in rows[0].length():
			var st := _cell(grid, width, min_r + r, min_c + c)
			var ch := rows[r][c]
			if ch == "." or ch == " ":
				if not st.is_empty():
					return false
			else:
				if st.is_empty():
					return false
				if not _cell_ok(st, String(key.get(ch, ""))):
					return false
	return true


# 键解析（W3-04）："#ns:tag" → Mc.items.in_tag(tag).has(item_id)；否则物品 id 等值
func _cell_ok(stack: McStack, key_str: String) -> bool:
	if key_str == "":
		return false
	if key_str.begins_with("#"):
		var tag := StringName(key_str.substr(1))
		return Mc.items.in_tag(tag).has(stack.item_id)
	return String(stack.item_id) == key_str


# 无序（W3-04）：非空格多重集 = ingredients 多重集（位置无关）；
# tag 成分可配任一成员，回溯配对，每格只用一次
func _shapeless_ok(grid: Array[McStack], ingredients: Array[StringName]) -> bool:
	var cells: Array[McStack] = []
	for st in grid:
		if st != null and not st.is_empty():
			cells.append(st)
	if cells.size() != ingredients.size():
		return false
	var used := []
	for i in cells.size():
		used.append(false)
	return _pair(ingredients, 0, cells, used)


func _pair(ingredients: Array[StringName], i: int, cells: Array[McStack], used: Array) -> bool:
	if i >= ingredients.size():
		return true
	for c in cells.size():
		if used[c]:
			continue
		var ing := String(ingredients[i])
		var ok := false
		if ing.begins_with("#"):
			ok = Mc.items.in_tag(StringName(ing.substr(1))).has(cells[c].item_id)
		else:
			ok = String(cells[c].item_id) == ing
		if ok:
			used[c] = true
			if _pair(ingredients, i + 1, cells, used):
				return true
			used[c] = false
	return false


# W3-04 契约 1：JSON 配方行 → McRecipe（字段 kind/pattern/key/ingredients/result_id/
# result_count/input/xp/cook_ticks；缺 result_count = 1；pattern → PackedStringArray、
# key 键为单字符 String、值为 String、ingredients → Array[StringName]）
func _from_dict(d: Dictionary) -> McRecipe:
	var recipe := McRecipe.new()
	recipe.kind = StringName(String(d.get("kind", "CRAFT_SHAPED")))
	var pattern: PackedStringArray = []
	for row_v: Variant in d.get("pattern", []):
		pattern.append(String(row_v))
	recipe.pattern = pattern
	var key: Dictionary = {}
	for k: Variant in d.get("key", {}).keys():
		key[String(k)] = String(d["key"][k])
	recipe.key = key
	var ingredients: Array[StringName] = []
	for ing_v: Variant in d.get("ingredients", []):
		ingredients.append(StringName(String(ing_v)))
	recipe.ingredients = ingredients
	recipe.result_id = StringName(String(d.get("result_id", "")))
	recipe.result_count = int(d.get("result_count", 1))
	recipe.input = StringName(String(d.get("input", "")))
	recipe.xp = float(d.get("xp", 0))
	recipe.cook_ticks = int(d.get("cook_ticks", 0))
	recipe.burn_ticks = int(d.get("burn_ticks", 0))
	return recipe
