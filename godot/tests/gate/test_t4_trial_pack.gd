## test_t4_trial_pack.gd — test
## 职责：TrialPack 黑盒门禁（T4 / A9）：load → has → match → unload 回滚 → 再 load
## interface: test_load_registers_block_and_recipe() / test_unload_rolls_back_then_reload()
## 依赖: 门面 Mc（blocks/items/recipes/packs；A-01 单一门面，票面 McXxx 写法按 Mc.xxx 落地）、GUT
## 可测性: 需 autoload 场景，headless GUT 跑（godot-headless.test.js 包装）
extends GutTest

const DIR := "res://packs/trial"


func after_each() -> void:
	Mc.packs.unload(&"trial")


func test_load_registers_block_and_recipe() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_false(Mc.packs.load(DIR), "已加载 → false")
	assert_false(Mc.packs.load("res://packs/__nope__"), "目录不存在 → false")
	assert_eq(Mc.packs.list(), [&"trial"] as Array[StringName])
	assert_true(Mc.blocks.has(&"trial:test_block"))
	var def := Mc.blocks.get_def(&"trial:test_block")
	assert_almost_eq(def.hardness, 1.5, 0.0001)
	assert_eq(def.render_kind, &"cube")
	var w := Mc.items.stack(&"minecraft:oak_planks")
	var e := Mc.items.stack(&"minecraft:oak_planks", 0)
	var grid: Array[McStack] = [w, w, w, w]
	var r := Mc.recipes.match(grid, 2)
	assert_not_null(r, "2x2 木板 → trial:test_block")
	if r != null:
		assert_eq(r.result_id, &"trial:test_block")
	var shifted: Array[McStack] = [e, e, e, e, w, w, e, w, w]
	assert_not_null(Mc.recipes.match(shifted, 3), "3x3 内整体平移仍匹配")
	var bad: Array[McStack] = [e, e, e, e, w, w, e, w, e]
	assert_null(Mc.recipes.match(bad, 3), "少一格不匹配")


func test_unload_rolls_back_then_reload() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_true(Mc.packs.unload(&"trial"))
	assert_false(Mc.blocks.has(&"trial:test_block"))
	assert_eq(Mc.packs.list().size(), 0)
	var w := Mc.items.stack(&"minecraft:oak_planks")
	var grid: Array[McStack] = [w, w, w, w]
	assert_null(Mc.recipes.match(grid, 2), "卸载后配方回滚")
	assert_true(Mc.packs.load(DIR), "再加载")
	assert_true(Mc.blocks.has(&"trial:test_block"))
