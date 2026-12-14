extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func level_cost(level: int) -> int:
	var curve_v: Variant = _Rule.value(&"xp_level_curve")
	var curve: Array = curve_v if curve_v is Array else []
	if curve.is_empty():
		return 1
	var idx := clampi(level, 0, curve.size() - 1)
	return maxi(1, int(curve[idx]))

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
