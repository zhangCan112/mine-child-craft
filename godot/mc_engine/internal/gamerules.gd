extends RefCounted

const _KEY_DEFAULTS := &"gamerule_defaults"
const _KEY_MAP := &"gamerule_rule_map"
const _KIND_ANY := 0
const _KIND_BOOL := 1
const _KIND_INT := 2

static var _values: Dictionary = {}
static var _rule_overrides: Dictionary = {}
static var has_overrides: bool = false
static var rev: int = 0

static func override_for(rule_key: StringName) -> Variant:
	if not has_overrides:
		return null
	if rule_key == _KEY_DEFAULTS or rule_key == _KEY_MAP:
		return null
	return _rule_overrides.get(rule_key, null)

static func get_rule(name: StringName, default: Variant = null) -> Variant:
	if _values.has(name):
		return _values[name]
	var table: Dictionary = _defaults_table()
	if _dict_has(table, name):
		return _dict_get(table, name)
	return default

static func set_rule(name: StringName, raw_val: Variant) -> bool:
	var defaults: Dictionary = _defaults_table()
	if not defaults.is_empty() and not _dict_has(defaults, name):
		return false
	var val: Variant = _coerce(raw_val, _expect_kind(defaults, name))
	if val == null:
		return false
	_values[name] = val
	var map: Dictionary = _map_table()
	if _dict_has(map, name):
		var mapped_v: Variant = _dict_get(map, name)
		if mapped_v is String or mapped_v is StringName:
			_rule_overrides[StringName(mapped_v)] = val
			has_overrides = true
	rev += 1
	if Mc.events != null:
		Mc.events.emit(&"gamerule_changed", [name, val])
	return true

static func list() -> Dictionary:
	var out: Dictionary = {}
	var table: Dictionary = _defaults_table()
	for k: Variant in table.keys():
		out[StringName(String(k))] = table[k]
	for k: Variant in _values.keys():
		out[k] = _values[k]
	return out

static func snapshot() -> Dictionary:
	var out: Dictionary = {}
	for k: Variant in _values.keys():
		out[String(k)] = _values[k]
	return out

static func restore(data: Dictionary, _version: int = 1) -> bool:
	reset()
	for k: Variant in data.keys():
		set_rule(StringName(String(k)), data[k])
	return true

static func reset() -> void:
	_values.clear()
	_rule_overrides.clear()
	has_overrides = false
	rev += 1

static func _defaults_table() -> Dictionary:
	var v: Variant = _read_rule_hook(_KEY_DEFAULTS)
	return v if v is Dictionary else {}

static func _map_table() -> Dictionary:
	var v: Variant = _read_rule_hook(_KEY_MAP)
	return v if v is Dictionary else {}

static func _read_rule_hook(key: StringName) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	if not cb.is_valid():
		return {}
	return cb.call(key, {})

static func _dict_has(d: Dictionary, name: StringName) -> bool:
	return d.has(name) or d.has(String(name))

static func _dict_get(d: Dictionary, name: StringName) -> Variant:
	if d.has(name):
		return d[name]
	return d.get(String(name), null)

static func _expect_kind(defaults: Dictionary, name: StringName) -> int:
	var v: Variant = _dict_get(defaults, name)
	if v is bool:
		return _KIND_BOOL
	if v is int or v is float:
		return _KIND_INT
	return _KIND_ANY

static func _coerce(raw: Variant, expect: int) -> Variant:
	if raw is bool:
		return raw if expect != _KIND_INT else null
	if raw is int:
		return raw if expect != _KIND_BOOL else null
	if raw is float:
		var f := float(raw)
		if not is_equal_approx(f, roundf(f)):
			return null
		return int(roundf(f)) if expect != _KIND_BOOL else null
	if raw is String:
		var s := String(raw).strip_edges()
		var low := s.to_lower()
		if low == "true":
			return true if expect != _KIND_INT else null
		if low == "false":
			return false if expect != _KIND_INT else null
		if s.is_valid_int():
			return int(s) if expect != _KIND_BOOL else null
	return null
