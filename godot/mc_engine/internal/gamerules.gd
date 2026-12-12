extends RefCounted

static func override_for(_rule_key: StringName) -> Variant:
	return null

static func snapshot() -> Dictionary:
	return {}

static func restore(_data: Dictionary, _version: int = 1) -> bool:
	return true

static func reset() -> void:
	pass
