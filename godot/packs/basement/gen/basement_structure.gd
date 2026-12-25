extends McGenerator

const _Layout := preload("res://packs/basement/layout/hall_layout.gd")

static var _request: Dictionary = {}

func _init() -> void:
	stage = &"structure"
	priority = 10
	set_meta(&"profile", "basement")

func apply(_chunk_pos: Vector2i, _world: McWorld, _rng: RandomNumberGenerator) -> void:
	pass

func stamps(_chunk_pos: Vector2i, _world: McWorld, _rng: RandomNumberGenerator) -> Array:
	if _request.is_empty():
		_request = _Layout.build()
	return [_request]
