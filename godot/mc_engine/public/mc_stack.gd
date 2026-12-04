## mc_stack.gd — public
## 职责：物品栈值类型（值语义：with_* 返回新对象；data 保留键 damage 引擎解释）；票 W4-05 契约 ④：工厂（McItems.stack）创建时盖 _max_stack，值方法只读盖好的数据——值类型不再依赖服务定位器（包卸载后盖好的上限不变；未盖戳 McStack.new() 回落缺省 64）
## interface: item_id/count/data · is_empty() / can_merge() / with_count()
## 依赖: 无（纯值；_max_stack 由 Mc.items.stack 工厂盖戳——工厂是唯一认识注册表的地方）
## 可测性: 零 Node·零 SceneTree；GUT tests/unit/test_stack_stamp.gd 盖戳 / 卸包对照
## 禁止事项: 不查 Mc 门面（值类型零服务定位器，T7 语义）；上限只来自工厂盖戳或缺省 64
class_name McStack
extends RefCounted

var item_id: StringName = &""
var count: int = 0
var data: Dictionary = {}
# 工厂盖戳的堆叠上限（缺省 64 = McItemDef 缺省；下划线成员，不占 T1 公开预算）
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
