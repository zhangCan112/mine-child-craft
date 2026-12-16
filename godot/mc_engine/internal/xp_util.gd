extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func curve_cost(curve: Array, level: int) -> int:
	if curve.is_empty():
		return 0
	var lv: int = maxi(level, 0)
	if lv < curve.size():
		return maxi(1, int(curve[lv]))
	var last_i: int = curve.size() - 1
	var last_v: int = int(curve[last_i])
	var slope: int = maxi(0, last_v - int(curve[last_i - 1])) if curve.size() >= 2 else 0
	return maxi(1, last_v + (lv - last_i) * slope)

static func level_cost(level: int) -> int:
	var curve_v: Variant = _Rule.value(&"xp_level_curve")
	var curve: Array = curve_v if curve_v is Array else []
	if curve.is_empty():
		return 1
	return curve_cost(curve, level)

static func spend_levels(player: McPlayer, levels: int) -> bool:
	if player == null or levels <= 0:
		return true
	if player.xp_level < levels:
		return false
	var total := 0
	for i in range(player.xp_level - levels, player.xp_level):
		total += level_cost(i)
	player.add_xp(-total)
	return true
