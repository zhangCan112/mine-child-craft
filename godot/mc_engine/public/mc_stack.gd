class_name McStack
extends RefCounted

var item_id: StringName = &""
var count: int = 0
var data: Dictionary = {}

var _max_stack: int = 64

func is_empty() -> bool:
	return item_id == &"" or count <= 0

func can_merge(other: McStack) -> bool:
	if other == null or is_empty() or other.is_empty():
		return false
	if other.item_id != item_id or other.data != data:
		return false
	return count + other.count <= _max_stack

func with_count(n: int) -> McStack:
	var s := McStack.new()
	s.item_id = item_id
	s.count = clampi(n, 0, _max_stack)
	s.data = data.duplicate()
	s._max_stack = _max_stack
	return s
