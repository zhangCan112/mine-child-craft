## inv_mirror.gd — internal
## 职责：McInventory（真值）⇄ Wyvernbox Inventory（镜像）纯函数——pull 建镜像 / push 回写 / stack_of 换算（票 W3-01 契约 3）
## interface: pull(inv, src, offset, cols) · push(inv, src, offset) · stack_of(item_stack)（全 static，无 class_name）
## 依赖: Mc（门面）、McStack / McInventory、Wyvernbox ItemStack / ItemType、item_type_cache.gd
## 可测性: headless GUT tests/unit/test_inv_bridge.gd
## 禁止事项: 不持有状态；不改 src（只读 pull，写只发生在 push）
extends RefCounted

const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")


# pull：inv.clear() 后逐格读 src.get_slot(offset + i)，非空建 ItemStack（mc_data 承载 McStack.data）
# 经 try_place_stack 放入 (i % cols, i / cols)（GridInventory 1×1 物品，行主序）
static func pull(inv: Inventory, src: McInventory, offset: int, cols: int) -> void:
	if inv == null or src == null:
		return
	inv.clear()
	var rows := _rows(inv)
	for i in range(cols * rows):
		var st := src.get_slot(offset + i)
		if st == null or st.is_empty():
			continue
		var ist := ItemStack.new(
			_Cache.shared().type_for(st.item_id), st.count,
			{"mc_data": st.data.duplicate(true)})
		ist.position_in_inventory = Vector2(i % cols, i / cols)
		inv.try_place_stack(ist, i % cols, i / cols)


# push：逐格 get_item_at_position → McStack，与 src.get_slot(offset + i) 的 id / count / data
# 任一不同才 set_slot（同一才静默，防 changed 回环）
static func push(inv: Inventory, src: McInventory, offset: int) -> void:
	if inv == null or src == null:
		return
	var cols: int = inv.width
	var rows := _rows(inv)
	for y in range(rows):
		for x in range(cols):
			var i := y * cols + x
			var st := stack_of(inv.get_item_at_position(x, y))
			var old := src.get_slot(offset + i)
			if old.item_id == st.item_id and old.count == st.count and old.data == st.data:
				continue
			src.set_slot(offset + i, st)


# Wyvernbox ItemStack → McStack：id = ItemType.name（W4-01 换显示名前是注册 id 字符串）、
# mc_data 还原 McStack.data；空 → 空栈
static func stack_of(item_stack: ItemStack) -> McStack:
	if item_stack == null or item_stack.count <= 0:
		return McStack.new()
	var data: Dictionary = {}
	if item_stack.extra_properties.has("mc_data"):
		data = (item_stack.extra_properties["mc_data"] as Dictionary).duplicate(true)
	return Mc.items.stack(StringName(String(item_stack.item_type.name)), item_stack.count, data)


# 镜像行数：GridInventory 用 height，一维 Inventory = 1
static func _rows(inv: Inventory) -> int:
	if &"height" in inv:
		return inv.height
	return 1
