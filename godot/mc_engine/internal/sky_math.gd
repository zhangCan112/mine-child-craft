extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func sun_angle(time_of_day: int, day_ticks: int) -> float:
	if day_ticks <= 0:
		return 0
	return TAU * float(time_of_day) / float(day_ticks)

static func moon_phase(tick_count: int, day_ticks: int) -> int:
	if day_ticks <= 0:
		return 0
	var off := int(_Rule.value(&"moon_phase_offset"))
	var day_index := floori(float(tick_count) / float(day_ticks))
	return ((day_index - off) % 8 + 8) % 8

static func daylight_sky_factor() -> float:
	if Mc.clock == null:
		return 1.0
	return Mc.clock.sky_light_factor()
