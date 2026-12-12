extends RefCounted

static func snapshot() -> Dictionary:
	return {}

static func restore(_data: Dictionary, _version: int = 1) -> bool:
	return true

static func reset() -> void:
	pass
