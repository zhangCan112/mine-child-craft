## item_type_cache.gd — internal
## 职责：item_id → Wyvernbox ItemType 会话级缓存（镜像桥建栈用；票 W3-01 契约 3）
## interface: shared() · type_for(item_id) · clear()（静态单例，无 class_name）
## 依赖: Mc（门面）、McItems / McItemDef、Wyvernbox ItemType
## 可测性: headless GUT tests/unit/test_inv_bridge.gd
## 禁止事项: 缓存只增不清（clear 由 HUD 会话收尾调）；不注册全局名
extends RefCounted

# mc_data 缺席键 = 空 data（与 pull 侧 {"mc_data": {}} 同值 ⇒ 空 data 栈可互叠，非空 data 不可——
# 与 McStack.can_merge 同语义；票面写 default_properties = {}，实测空字典与 {"mc_data": {}} 不等致
# try_add_item 不叠，故补键，偏差记票尾）
const _DEFAULT_EXTRA := {"mc_data": {}}

static var _shared: RefCounted = null

var _types: Dictionary = {}


static func shared() -> RefCounted:
	if _shared == null:
		_shared = load("res://mc_engine/internal/hud/item_type_cache.gd").new()
	return _shared


func type_for(item_id: StringName) -> ItemType:
	if _types.has(item_id):
		return _types[item_id]
	var def := McItemDef.new()
	if Mc.items.has(item_id):
		def = Mc.items.get_def(item_id)
	var t := ItemType.new()
	# 偏差记 W4-01 票尾：票面契约 5 要求 name 换 HudText.item_name（显示名），但 inv_mirror.stack_of
	# 以 ItemType.name 还原 McStack.item_id（W3-01 mirror 契约）→ name 必须保持注册 id；
	# 显示名只在渲染侧（item_name 组件 / tooltip）经 HudText.item_name 现场解析
	t.name = String(item_id)
	t.max_stack_count = def.max_stack
	var icon: Variant = def.get("icon")
	t.texture = icon if icon is Texture2D else null
	t.in_inventory_width = 1
	t.in_inventory_height = 1
	t.default_properties = _DEFAULT_EXTRA.duplicate(true)
	_types[item_id] = t
	return t


func clear() -> void:
	_types.clear()
