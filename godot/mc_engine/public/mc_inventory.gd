class_name McInventory
extends RefCounted

signal changed

var size: int = 0

var _slots: Array[McStack] = []
var _add_limit: int = -1

func _init(p_size := 36, p_add_limit := -1) -> void:
	size = p_size
	_add_limit = p_add_limit
	for i in range(size):
		_slots.append(McStack.new())

func get_slot(i: int) -> McStack:
	if i < 0 or i >= size:
		return McStack.new()
	return _slots[i]

func set_slot(i: int, stack: McStack) -> void:
	if i < 0 or i >= size:
		push_error("McInventory.set_slot：越界 %d，忽略" % i)
		return
	if stack == null:
		stack = McStack.new()
	_slots[i] = stack
	changed.emit()

func add(stack: McStack) -> int:
	if stack == null or stack.is_empty():
		return 0
	var mx := _max_stack(stack.item_id)
	var remaining: int = stack.count
	var lim: int = size if _add_limit < 0 else mini(_add_limit, size)
	for i in range(lim):
		if remaining <= 0:
			break
		var slot := _slots[i]
		if not slot.is_empty() and slot.item_id == stack.item_id and slot.count < mx and slot.data == stack.data:
			var take: int = mini(mx - slot.count, remaining)
			slot.count += take
			remaining -= take
	for i in range(lim):
		if remaining <= 0:
			break
		if _slots[i].is_empty():
			var take: int = mini(mx, remaining)
			var s := McStack.new()
			s.item_id = stack.item_id
			s.count = take
			s.data = stack.data.duplicate()
			_slots[i] = s
			remaining -= take
	if remaining < stack.count:
		changed.emit()
	return remaining

func remove(id: StringName, n: int) -> int:
	var removed: int = 0
	for i in range(size):
		if removed >= n:
			break
		var slot := _slots[i]
		if slot.is_empty() or slot.item_id != id:
			continue
		var take: int = mini(slot.count, n - removed)
		slot.count -= take
		removed += take
		if slot.count <= 0:
			_slots[i] = McStack.new()
	if removed > 0:
		changed.emit()
	return removed

func count_of(id: StringName) -> int:
	var n: int = 0
	for slot in _slots:
		if not slot.is_empty() and slot.item_id == id:
			n += slot.count
	return n

func _to_array() -> Array:
	var out: Array = []
	for s in _slots:
		if s.is_empty():
			out.append([])
		else:
			out.append([String(s.item_id), s.count, s.data.duplicate()])
	return out

func _from_array(a: Array) -> void:
	var ok_len: bool = a.size() == size or (_add_limit > 0 and a.size() == _add_limit)
	if not ok_len:
		push_error("McInventory._from_array：长度 %d ≠ size %d，忽略" % [a.size(), size])
		return
	for i in range(size):
		var s := McStack.new()
		if i < a.size():
			var slot_v: Variant = a[i]
			if slot_v is Array and (slot_v as Array).size() >= 3:
				var slot: Array = slot_v
				var cnt := int(slot[1])
				if not String(slot[0]).is_empty() and cnt > 0:
					s.item_id = StringName(String(slot[0]))
					s.count = cnt
					if slot[2] is Dictionary:
						s.data = slot[2]
		_slots[i] = s
	changed.emit()

func _max_stack(id: StringName) -> int:
	if Mc.items.has(id):
		return (Mc.items.get_def(id) as McItemDef).max_stack
	return McItemDef.new().max_stack
