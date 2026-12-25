extends RefCounted

static func shift_transfer(src: McInventory, slot: int, dst: McInventory) -> int:
	var stack := src.get_slot(slot)
	if stack == null or stack.is_empty():
		return 0
	var left: int = dst.add(stack)
	var moved := stack.count - left
	if left > 0:
		src.set_slot(slot, stack.with_count(stack.count - moved))
	else:
		src.set_slot(slot, McStack.new())
	return moved

static func split_half(inv: McInventory, slot: int) -> McStack:
	var take := McStack.new()
	var stack := inv.get_slot(slot)
	if stack == null or stack.is_empty():
		return take
	var grab := stack.count - stack.count / 2
	take.item_id = stack.item_id
	take.count = grab
	take.data = stack.data.duplicate()
	take._max_stack = stack._max_stack
	var rest := stack.count - grab
	if rest > 0:
		inv.set_slot(slot, stack.with_count(rest))
	else:
		inv.set_slot(slot, McStack.new())
	return take

static func drag_distribute(cursor: McStack, inv: McInventory, target_slots: Array[int],
		right_click: bool = false) -> McStack:
	var rest := McStack.new()
	if cursor == null or cursor.is_empty() or inv == null:
		return rest
	rest.item_id = cursor.item_id
	rest.data = cursor.data.duplicate()
	rest._max_stack = cursor._max_stack
	var per := 0
	if not right_click and not target_slots.is_empty():
		per = cursor.count / target_slots.size()
	var left := cursor.count
	for slot: int in target_slots:
		var give := per
		if give <= 0 or right_click:
			give = 1
		give = mini(give, left)
		if give <= 0:
			continue
		left -= _place(inv, slot, cursor, give)
	rest.count = left
	return rest

static func shift_craft_all(grid: Array[McStack], width: int, target: McInventory) -> int:
	var made := 0
	while made < 1000:
		var recipe := Mc.recipes.match(grid, width)
		if recipe == null:
			break
		if room_for(target, recipe.result_id, recipe.result_count, {}) < recipe.result_count:
			break
		_consume_grid(grid)
		target.add(Mc.items.stack(recipe.result_id, recipe.result_count))
		made += 1
	return made

static func room_for(inv: McInventory, id: StringName, n: int, data: Dictionary) -> int:
	var space := 0
	var lim: int = inv.size if inv._add_limit < 0 else mini(inv._add_limit, inv.size)
	for i in range(lim):
		var st := inv.get_slot(i)
		if st == null or st.is_empty():
			space += _max_of(id)
		elif st.item_id == id and st.data == data:
			space += _max_of(id) - st.count
		if space >= n:
			return space
	return space

static func _max_of(id: StringName) -> int:
	return Mc.items.stack(id, 1)._max_stack

static func _consume_grid(grid: Array[McStack]) -> void:
	for i in range(grid.size()):
		var st := grid[i]
		if st == null or st.is_empty():
			continue
		var rest := st.count - 1
		if rest > 0:
			grid[i] = st.with_count(rest)
		else:
			grid[i] = McStack.new()

static func _place(inv: McInventory, slot: int, src: McStack, n: int) -> int:
	var mx := src._max_stack
	var cur := inv.get_slot(slot)
	if cur != null and not cur.is_empty():
		if cur.item_id != src.item_id or cur.data != src.data:
			return 0
		var take := mini(mx - cur.count, n)
		if take <= 0:
			return 0
		inv.set_slot(slot, cur.with_count(cur.count + take))
		return take
	var fresh := mini(mx, n)
	if fresh <= 0:
		return 0
	var placed := McStack.new()
	placed.item_id = src.item_id
	placed.count = fresh
	placed.data = src.data.duplicate()
	placed._max_stack = mx
	inv.set_slot(slot, placed)
	return fresh
