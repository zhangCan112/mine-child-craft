extends RefCounted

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
