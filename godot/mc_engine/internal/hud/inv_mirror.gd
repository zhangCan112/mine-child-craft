extends RefCounted

const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")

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

static func stack_of(item_stack: ItemStack) -> McStack:
	if item_stack == null or item_stack.count <= 0:
		return McStack.new()
	var data: Dictionary = {}
	if item_stack.extra_properties.has("mc_data"):
		data = (item_stack.extra_properties["mc_data"] as Dictionary).duplicate(true)
	return Mc.items.stack(StringName(String(item_stack.item_type.name)), item_stack.count, data)

static func _rows(inv: Inventory) -> int:
	if &"height" in inv:
		return inv.height
	return 1
