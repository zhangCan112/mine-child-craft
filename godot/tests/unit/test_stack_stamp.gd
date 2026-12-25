extends GutTest

const DIR := "res://packs/vanilla"

func after_each() -> void:
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")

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
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(s.can_merge(other), "卸包后盖戳栈 can_merge 语义不变（1 + 1 > 1）")
	assert_eq(s.with_count(9).count, 1, "with_count 仍按盖戳上限钳位")
	var loose3 := McStack.new()
	loose3.item_id = &"minecraft:stick"
	loose3.count = 1
	assert_true(loose.can_merge(loose3), "未盖戳对照组回落缺省 64 → true（值语义，不查注册表）")

func test_inventory_add_respects_limit() -> void:
	assert_true(Mc.packs.load(DIR))
	var inv := McInventory.new(2)
	var big := Mc.items.stack(&"minecraft:stick", 64)
	big.count = 163
	assert_eq(inv.add(big), 35, "2 格 × 上限 64 = 128 → 余 35")
	assert_eq(inv.count_of(&"minecraft:stick"), 128, "入包叠加合计 128")
	var inv2 := McInventory.new(1)
	var pick := Mc.items.stack(&"minecraft:wooden_pickaxe", 3)
	assert_eq(pick.count, 1, "工厂创建即按盖戳上限钳位")
	assert_eq(inv2.add(pick), 0, "镐入空格")
	assert_eq(inv2.add(Mc.items.stack(&"minecraft:wooden_pickaxe", 1)), 1, "镐上限 1 → 叠不进")

func test_block_state_stamp_and_peek() -> void:
	assert_true(Mc.packs.load(DIR))
	var st := Mc.blocks.state(&"minecraft:oak_log", {"axis": &"x"})
	assert_not_null(st._def, "工厂盖戳 _def")
	assert_eq(st.def().id, &"minecraft:oak_log", "def() 走盖戳引用")
	var air := McBlockState.new()
	assert_null(air.def(), "未注册 id → def() 静默 null")
	var w := st.with({"axis": &"x"})
	assert_eq(w.props.size(), 0, "with() 去缺省属性（axis = 首值 x）→ props 空")
	var w2 := st.with({"axis": &"z", "bogus": 1})
	assert_eq(w2.props.size(), 1, "非法属性被 _normalize 丢弃，合法非缺省保留")
	for err in get_errors():
		err.handled = true
