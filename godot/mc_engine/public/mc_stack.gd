## mc_stack.gd — public
## 职责：物品栈值类型（值语义：with_* 返回新对象；data 保留键 damage 引擎解释）
## interface: item_id/count/data · is_empty() / can_merge() / with_count()
## 依赖: Mc.items（McItems.get_def 供 max_stack）
## 可测性: 零 Node·零 SceneTree；GUT 经 tests/gate/test_t4 间接验证
class_name McStack
extends RefCounted

var item_id: StringName = &""
var count: int = 0
var data: Dictionary = {}


func is_empty() -> bool:
	return item_id == &"" or count <= 0


func can_merge(other: McStack) -> bool:
	if other == null or is_empty() or other.is_empty():
		return false
	if other.item_id != item_id or other.data != data:
		return false
	return count + other.count <= Mc.items.get_def(item_id).max_stack


func with_count(n: int) -> McStack:
	var s := McStack.new()
	s.item_id = item_id
	s.count = n
	s.data = data.duplicate()
	return s
