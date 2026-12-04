## mc_inventory.gd — public
## 职责：库存纯值类（玩家背包 / 箱子 / 熔炉 / 合成格同一模型；W2-03 的 McPlayer.inventory 类型前置；W3-02 加存档快照 _to_array / _from_array）
## interface: size · get_slot / set_slot / add / remove / count_of · signal changed
## 依赖: Mc（门面）、McStack / McItemDef（堆叠上限）
## 可测性: 零 Node·零 SceneTree（tests/unit/test_entities_raycast.gd 直测）
## 禁止事项: 任何写都发 changed；空槽 = McStack 空栈（is_empty()）；越界只 push_error 忽略，不抛错
class_name McInventory
extends RefCounted

signal changed

var size: int = 0

var _slots: Array[McStack] = []


func _init(p_size := 36) -> void:
	# 36 = 玩家背包格数（0–8 快捷栏 + 9–35 主格，结构缺省，T3 file_allow 登记）
	size = p_size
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


# 先叠后空格，返回未放入数
func add(stack: McStack) -> int:
	if stack == null or stack.is_empty():
		return 0
	var mx := _max_stack(stack.item_id)
	var remaining: int = stack.count
	for i in range(size):
		if remaining <= 0:
			break
		var slot := _slots[i]
		if not slot.is_empty() and slot.item_id == stack.item_id and slot.count < mx and slot.data == stack.data:
			var take: int = mini(mx - slot.count, remaining)
			slot.count += take
			remaining -= take
	for i in range(size):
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


# 返回实际移除数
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


# ===== W3-02 契约 4：存档快照（逐槽 [String(id), count, data]，空槽 = []）=====

func _to_array() -> Array:
	var out: Array = []
	for s in _slots:
		if s.is_empty():
			out.append([])
		else:
			out.append([String(s.item_id), s.count, s.data.duplicate()])
	return out


# 长度 ≠ size → push_error 忽略；JSON 反序列化容错（空槽 / 缺键 → 空栈）；成功后 changed
func _from_array(a: Array) -> void:
	if a.size() != size:
		push_error("McInventory._from_array：长度 %d ≠ size %d，忽略" % [a.size(), size])
		return
	for i in range(size):
		var s := McStack.new()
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


# 堆叠上限：注册表缺省回落 McItemDef 缺省（不写死字面量）
func _max_stack(id: StringName) -> int:
	if Mc.items.has(id):
		return (Mc.items.get_def(id) as McItemDef).max_stack
	return McItemDef.new().max_stack
