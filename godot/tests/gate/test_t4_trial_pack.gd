## test_t4_trial_pack.gd — test
## 职责：TrialPack 黑盒门禁（T4 / A9）：load → has → match → unload 回滚 → 再 load
## interface: test_load_registers_block_and_recipe() / test_unload_rolls_back_then_reload() / test_can_edit_hook_args()（W5 审查 R2：钩子四参语义）
## 依赖: 门面 Mc（blocks/items/recipes/packs；A-01 单一门面，票面 McXxx 写法按 Mc.xxx 落地）、GUT
## 可测性: 需 autoload 场景，headless GUT 跑（godot-headless.test.js 包装）
extends GutTest

const DIR := "res://packs/trial"
const _Column := preload("res://mc_engine/internal/chunk_column.gd")  # t2:allow 夹具列状态机（test_container / test_save 同款）
const OVEN_POS := Vector3i(4, 70, 4)


func after_each() -> void:
	Mc.packs.unload(&"trial")
	Mc.packs.unload(&"vanilla")
	Mc.game._current_slot = -1
	Mc.world._end()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	_remove_slot()


func _remove_slot() -> void:
	var dir := "user://mc/"  # t2:allow 清理存档槽（test_save 同款）
	if not DirAccess.dir_exists_absolute(dir):  # t2:allow 清理存档槽（test_save 同款）
		return
	for d: String in DirAccess.get_directories_at(dir):  # t2:allow 清理存档槽（test_save 同款）
		for f: String in DirAccess.get_files_at(dir + d):  # t2:allow 清理存档槽（test_save 同款）
			DirAccess.remove_absolute(dir + d + "/" + f)  # t2:allow 清理存档槽（test_save 同款）
		DirAccess.remove_absolute(dir + d)  # t2:allow 清理存档槽（test_save 同款）


func _put_test_column() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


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


## W5 审查 R2 回归：can_edit 钩子实参 (kind, pos, state, player)——place 时 state = 将放置的新方块、
## 其余 kind = 被替换的旧方块（§4.4"禁放 TNT"示例据此判新方块）；player = McPlayer | null
func test_can_edit_hook_args() -> void:
	assert_true(Mc.packs.load(DIR))
	_put_test_column()
	var calls: Array = []
	var rec := func(kind: StringName, pos: Vector3i, state: McBlockState, player) -> bool:
		calls.append([kind, pos, state, player])
		return true
	var h := Mc.hooks.set_hook(&"can_edit", rec)
	var pos := Vector3i(4, 70, 4)
	var block := Mc.blocks.state(&"trial:test_block")
	assert_true(Mc.world.edit(pos, block, &"player_place"), "place 放行")
	assert_true(Mc.world.edit(pos, _Column.Section._AIR, &"player_break"), "break 放行")
	Mc.hooks.reset(h)
	assert_eq(calls.size(), 2, "钩子恰调 2 次")
	if calls.size() == 2:
		assert_eq(calls[0][0], &"player_place", "① kind = player_place")
		assert_eq(calls[0][1], pos, "① pos = 目标格")
		assert_eq((calls[0][2] as McBlockState).def_id, &"trial:test_block", "① place 时 state = 将放置的新方块")
		assert_true(calls[0][3] == null or calls[0][3] is McPlayer, "① player = McPlayer | null")
		assert_eq(calls[1][0], &"player_break", "② kind = player_break")
		assert_eq((calls[1][2] as McBlockState).def_id, &"trial:test_block", "② break 时 state = 被替换的旧方块")
		assert_true(calls[1][3] == null or calls[1][3] is McPlayer, "② player = McPlayer | null")
	Mc.world._end()


# W3-03 扩展（验收 3）：零脚本容器 trial:oven —— get_container 3 槽 + 存档 round-trip +
# use_block 赢家四参类型化调用 + unload → null / 钩子空 + 再 load 容器内容恢复
func test_container_and_use_block_hook() -> void:
	_remove_slot()
	assert_true(Mc.packs.load(DIR))
	assert_true(Mc.blocks.has(&"trial:oven"))
	var odef := Mc.blocks.get_def(&"trial:oven")
	assert_eq(odef.inventory_size, 3, "oven inventory_size = 3")
	assert_eq(odef.screen, &"furnace", "oven screen = furnace")
	assert_almost_eq(odef.hardness, 3.5, 0.0001, "oven hardness = 3.5")
	# 零脚本：def 无附加脚本
	_put_test_column()
	var oven := Mc.blocks.state(&"trial:oven")
	assert_true(Mc.world.edit(OVEN_POS, oven), "edit 放 oven")
	var c := Mc.world.get_container(OVEN_POS)
	assert_not_null(c, "get_container 非空")
	if c == null:
		return
	assert_eq(c.size, 3, "容器 3 槽")
	var st := McStack.new()
	st.item_id = &"minecraft:oak_planks"
	st.count = 7
	c.set_slot(1, st)
	# 存档 round-trip：save → end_world(false) → load → 列就绪 → 槽 1 planks×7
	Mc.game._current_slot = 1
	assert_true(await Mc.save.save(1), "save 完成")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	assert_null(Mc.world.get_container(OVEN_POS), "世界已清 → null")
	assert_true(Mc.save.load(1), "load(1)")
	# 列就绪：decode 入表为 LOADING（真机由 streamer 推进）→ 夹具推进到 GENERATED
	#（不重建夹具列：decoded 列已含 oven，覆盖会抹掉方块）
	var col = Mc.world._column_at(Vector2i.ZERO)
	assert_not_null(col, "存档列回载")
	if col != null and col.state < _Column._GENERATED:
		col.state = _Column._GENERATED
	var c2 := Mc.world.get_container(OVEN_POS)
	assert_not_null(c2, "载入后容器重建")
	if c2 != null:
		assert_eq(c2.size, 3, "重建容器 3 槽")
		assert_eq(c2.get_slot(1).item_id, &"minecraft:oak_planks", "槽 1 planks")
		assert_eq(c2.get_slot(1).count, 7, "槽 1 ×7")
	# use_block 赢家：四参类型化调用；trial:test_block → true，其它 → false
	var cb := Mc.hooks.get_hook(&"use_block")
	assert_true(cb.is_valid(), "use_block 钩子已注册")
	assert_true(cb.call(OVEN_POS, Mc.blocks.state(&"trial:test_block"), null, null),
		"test_block → 消费 true")
	assert_false(cb.call(OVEN_POS, Mc.blocks.state(&"trial:oven"), null, null),
		"其它方块 → false")
	# unload：盖戳状态值语义不变（票 W4-05 契约 4：def 引用随工厂盖在状态上，卸包后仍可读）
	# → 容器登记保留可访问；未盖戳状态的 def() 才静默回 null（test_stack_stamp 对照）
	assert_true(Mc.packs.unload(&"trial"))
	assert_not_null(Mc.world.get_container(OVEN_POS), "unload 后盖戳状态值语义不变（容器可访问）")
	assert_false(Mc.hooks.get_hook(&"use_block").is_valid(), "teardown 后钩子空")
	assert_true(Mc.packs.load(DIR), "再加载")
	var c3 := Mc.world.get_container(OVEN_POS)
	assert_not_null(c3, "重注册后容器恢复")
	if c3 != null:
		assert_eq(c3.get_slot(1).item_id, &"minecraft:oak_planks", "内容恢复 planks")
		assert_eq(c3.get_slot(1).count, 7, "内容恢复 ×7")
	assert_true(c3 == c2, "同一登记对象（字典常驻）")


# W5-03 扩展（验收 6）：trial:oven 零脚本受益 VanillaPack 熔炉逻辑 —— vanilla + trial 双包
# （逻辑 / 煤燃料表来自 vanilla，配方 / 产物 def 来自 trial）→ 40 tick 出 1 件 trial:baked +
# 收到 furnace_progress
func test_oven_smelts_via_vanilla_logic() -> void:
	_remove_slot()
	# trial 先载（注册序首个匹配：oak_log SMELT 归 trial 40 tick，不落 vanilla 木炭 200 tick）；
	# vanilla 后载供熔炉逻辑 + 煤燃料表（caller 定序契约：mc_packs §load 注释）
	assert_true(Mc.packs.load(DIR), "trial（oven + bake 配方）")
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla（熔炉逻辑 + 煤燃料）")
	_put_test_column()
	# 平地（防炉子悬空无碍；夹具列本就空）
	var oven := Mc.blocks.state(&"trial:oven")
	assert_true(Mc.world.edit(OVEN_POS, oven), "edit 放 trial:oven")
	var c := Mc.world.get_container(OVEN_POS)
	assert_not_null(c, "容器前置")
	if c == null:
		return
	var progress: Array = []
	Mc.events.on(&"furnace_progress", func(_pos: Vector3i, _b: float, _k: float) -> void:
		progress.append(1))
	c.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 1))
	c.set_slot(1, Mc.items.stack(&"minecraft:coal", 1))
	var target := Mc.clock.tick_count + 44
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	assert_eq(c.get_slot(2).item_id, &"trial:baked", "40 tick 出 1 件 trial:baked")
	assert_eq(c.get_slot(2).count, 1, "count 1")
	assert_true(progress.size() >= 20, "收到 furnace_progress（%d 次）" % progress.size())
	assert_true(Mc.packs.unload(&"trial"), "收尾 unload trial")
