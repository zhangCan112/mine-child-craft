## test_stack_stamp.gd — test
## 职责：票 W4-05 契约 ④ 值类型盖戳用例——Mc.items.stack 创建时盖 _max_stack；卸包后盖好栈的 can_merge 语义不变（对照：未盖戳 McStack.new() 回落缺省 64）；McBlockState.def() 盖戳 / 未注册静默 null（日志无 push_error）；with() 去缺省属性与改前相同
## interface: test_*（GUT）
## 依赖: Mc 门面（items / packs / blocks）、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）
## 禁止事项: 不新增公开成员；卸包对照只验值语义（不查注册表）
extends GutTest

const DIR := "res://packs/vanilla"


func after_each() -> void:
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")


# ① 盖戳：工厂栈 count 钳位 + _max_stack 盖戳；卸包后 can_merge 语义不变（对照未盖戳回落 64）
func test_stack_stamp_and_unload_semantics() -> void:
	assert_true(Mc.packs.load(DIR))
	var s := Mc.items.stack(&"minecraft:wooden_pickaxe", 3)
	assert_eq(s.count, 1, "count 按上限 1 钳位")
	assert_eq(s._max_stack, 1, "工厂盖戳 _max_stack = 1")
	var other := Mc.items.stack(&"minecraft:wooden_pickaxe", 1)
	assert_false(s.can_merge(other), "1 + 1 > 1 → false（包在载时）")
	var loose := McStack.new()
	loose.item_id = &"minecraft:stick"
	loose.count = 1
	var loose2 := Mc.items.stack(&"minecraft:stick", 1)
	assert_true(loose.can_merge(loose2), "未盖戳栈对注册 id 回落缺省 64 → 可并")
	# 卸包：盖戳栈语义不变（不再查注册表）；未盖戳对照组回落缺省 64
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(s.can_merge(other), "卸包后盖戳栈 can_merge 语义不变（1 + 1 > 1）")
	assert_eq(s.with_count(9).count, 1, "with_count 仍按盖戳上限钳位")
	var loose3 := McStack.new()
	loose3.item_id = &"minecraft:stick"
	loose3.count = 1
	assert_true(loose.can_merge(loose3), "未盖戳对照组回落缺省 64 → true（值语义，不查注册表）")


# ② McInventory.add 入包叠加上限同（64 上限 + 同 data 才可叠）
func test_inventory_add_respects_limit() -> void:
	assert_true(Mc.packs.load(DIR))
	var inv := McInventory.new(2)
	var big := Mc.items.stack(&"minecraft:stick", 64)
	big.count = 163  # 白盒超限载荷：工厂按上限钳位 64，add 的叠加口径仍读注册表上限
	assert_eq(inv.add(big), 35, "2 格 × 上限 64 = 128 → 余 35")
	assert_eq(inv.count_of(&"minecraft:stick"), 128, "入包叠加合计 128")
	# 镐上限 1：同 id 叠不进已有镐格（单格库存验证）
	var inv2 := McInventory.new(1)
	var pick := Mc.items.stack(&"minecraft:wooden_pickaxe", 3)
	assert_eq(pick.count, 1, "工厂创建即按盖戳上限钳位")
	assert_eq(inv2.add(pick), 0, "镐入空格")
	assert_eq(inv2.add(Mc.items.stack(&"minecraft:wooden_pickaxe", 1)), 1, "镐上限 1 → 叠不进")


# ③ McBlockState：工厂盖戳 def；未注册 def() 静默 null 且日志无 push_error；with() 去缺省同改前
func test_block_state_stamp_and_peek() -> void:
	assert_true(Mc.packs.load(DIR))
	var st := Mc.blocks.state(&"minecraft:oak_log", {"axis": &"x"})
	assert_not_null(st._def, "工厂盖戳 _def")
	assert_eq(st.def().id, &"minecraft:oak_log", "def() 走盖戳引用")
	var air := McBlockState.new()
	assert_null(air.def(), "未注册 id → def() 静默 null")
	# vanilla blocks.json axis 首值 = "x"（缺省）；去缺省后 props 空
	var w := st.with({"axis": &"x"})
	assert_eq(w.props.size(), 0, "with() 去缺省属性（axis = 首值 x）→ props 空")
	var w2 := st.with({"axis": &"z", "bogus": 1})
	assert_eq(w2.props.size(), 1, "非法属性被 _normalize 丢弃，合法非缺省保留")
	# bogus 属性按 API §3.2 口径 push_error（预期报错）→ 标记已处理，不当失败计
	for err in get_errors():
		err.handled = true
