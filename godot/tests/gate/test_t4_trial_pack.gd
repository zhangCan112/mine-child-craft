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


## w0-review-a 修订回归（R1/R2/R3/R5）
func test_review_a_revisions() -> void:
	# R1：版本口径 = McPacks.API_VERSION = "0.1"
	assert_eq(Mc.version(), "0.1", "version() 回 API 版本 0.1")
	assert_true(Mc.packs.load(DIR))
	var e := Mc.items.stack(&"minecraft:oak_planks", 0)
	var w := Mc.items.stack(&"minecraft:oak_planks")
	# R2：pattern 自带空边列（API 例 [".S.",".S."] 裁后 2x1）须可匹配
	var col: Array[McStack] = [e, w, e, w]
	var r := Mc.recipes.match(col, 2)
	assert_not_null(r, "[.S.,.S.] 裁包围盒后匹配")
	if r != null:
		assert_eq(r.result_id, &"trial:stick")
	var col3: Array[McStack] = [e, e, e, e, w, e, e, w, e]
	assert_not_null(Mc.recipes.match(col3, 3), "3x3 内 1x2 列仍匹配")
	# R5：state() 校验 + 去缺省归一化（"north" 是 properties 首值 = 缺省）
	var s := Mc.blocks.state(&"trial:test_block", {"facing": "south"})
	assert_true(s.props == {"facing": "south"}, "合法非缺省属性保留")
	var s2 := Mc.blocks.state(&"trial:test_block", {"facing": "north"})
	assert_eq(s2.props.size(), 0, "等于缺省值（首值）的属性不写入")
	var s3 := s.with({"facing": "north"})
	assert_eq(s3.props.size(), 0, "with() 回缺省值同样去掉")
	var s4 := s.with({"bogus": 1, "facing": "east"})
	assert_true(s4.props == {"facing": "east"}, "未知属性丢弃、合法属性保留")
	var air := Mc.blocks.state(&"mc:unregistered", {"facing": "north"})
	assert_true(air.is_air(), "未注册 id → 报错回空气")
	# R3：glob 归零（数据目录缺失）必须红，不许静默成功
	assert_false(Mc.packs.load("res://tests/fixtures/broken_pack"), "零数据包 load → false")
	assert_false(Mc.packs.has(&"broken"), "零数据包不进 _order")
	# 上述断言依赖引擎按契约 push_error（去缺省前的校验报错属预期），标记为已处理
	for err in get_errors():
		err.handled = true
