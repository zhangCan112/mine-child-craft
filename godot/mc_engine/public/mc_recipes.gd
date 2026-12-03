## mc_recipes.gd — public
## 职责：配方注册表（Mc.recipes）；W0 只做 CRAFT_SHAPED 有序含镜像含平移匹配
## interface: register / match / smelt_result / fuel_ticks（engine-api §3.2；smelt/fuel W1-10）
## 依赖: Mc（门面）、McRecipe / McStack、McPacks._loading_id（登记归属）
## 可测性: 零 SceneTree；GUT 黑盒经 tests/gate/test_t4 验证
class_name McRecipes
extends Node

var _recipes: Array[McRecipe] = []
var _owner: Dictionary = {}
var _loading_id: StringName = &""


func register(recipe: McRecipe) -> void:
	if _loading_id == &"":
		push_error("McRecipes.register 仅限包 _setup 期")
		return
	if recipe == null or recipe.result_id == &"":
		push_error("McRecipes.register：recipe 为空或 result_id 为空，忽略")
		return
	if recipe.kind != &"CRAFT_SHAPED" and recipe.kind != &"CRAFT_SHAPELESS" \
			and recipe.kind != &"SMELT" and recipe.kind != &"FUEL":
		push_error("McRecipes.register：未知 kind %s，忽略" % recipe.kind)
		return
	_recipes.append(recipe)
	_owner[recipe] = _loading_id


func match(grid: Array[McStack], width: int) -> McRecipe:
	# W0：CRAFT_SHAPED；grid 行主序，height = grid.size() / width；宽限 2 / 3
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
	for recipe in _recipes:
		if recipe.kind != &"CRAFT_SHAPED":
			continue
		var rows := _rows(recipe.pattern)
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
	return null


func smelt_result(_input_id: StringName) -> McStack:
	# W1-10：烧炼表真实现占位，W0 恒返回空栈
	var s := McStack.new()
	return s


func fuel_ticks(_item_id: StringName) -> int:
	# W1-10：燃料表真实现占位，W0 恒 0
	return 0


func _begin_pack(id: StringName) -> void:
	_loading_id = id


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
	# 逐格比对：pattern 空位（. / 空格）须空格；物品键比对 String(item_id)；# 标签键 W0 不匹配
	for r in rows.size():
		for c in rows[0].length():
			var st := _cell(grid, width, min_r + r, min_c + c)
			var ch := rows[r][c]
			var is_empty_cell := st.is_empty()
			if ch == "." or ch == " ":
				if not is_empty_cell:
					return false
			else:
				if is_empty_cell:
					return false
				var expected := String(key.get(ch, ""))
				if expected == "" or expected.begins_with("#"):
					return false
				if String(st.item_id) != expected:
					return false
	return true
