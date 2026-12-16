extends RefCounted

const _OVERWORLD := &"overworld"
const _NETHER := &"nether"

static func is_night(tod: int, phases: Dictionary) -> bool:
	if phases.is_empty():
		return false
	return tod >= int(phases.get("night_start", 0)) and tod < int(phases.get("sunrise_start", 0))

static func mood_for(layer: StringName, night: bool, danger: bool) -> StringName:
	if layer == _NETHER:
		return &"nether"
	if layer != _OVERWORLD:
		return &"night"
	if danger:
		return &"battle"
	return &"night" if night else &"day"
