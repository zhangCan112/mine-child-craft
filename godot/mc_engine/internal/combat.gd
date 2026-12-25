extends RefCounted

static func cooldown_mult(t: int, T: float, table: Dictionary) -> float:
	if T <= 0.0:
		return 1.0
	var tmin := float(table.get("min", 1.0))
	var u := clampf((float(t) + float(table.get("bias", 0.0))) / T, 0.0, 1.0)
	return clampf(tmin + u * u * float(table.get("span", 0.0)), tmin, 1.0)

static func is_crit(on_floor: bool, vy: float, mult: float, sprint: bool, in_water: bool,
		table: Dictionary) -> bool:
	return not on_floor and vy < 0.0 and mult > float(table.get("crit_charge_mult", 1.1)) \
		and not sprint and not in_water

static func knockback_vec(dir: Vector3, rule_table: Dictionary, sprint_bonus: float) -> Vector3:
	var flat := Vector3(dir.x, 0.0, dir.z).normalized()
	return flat * (float(rule_table.get("horizontal", 0.0)) + sprint_bonus) \
		+ Vector3.UP * float(rule_table.get("vertical", 0.0))

static func melee_reach(a_hitbox: Vector2, b_hitbox: Vector2, pad: float) -> float:
	return a_hitbox.x * 0.5 + b_hitbox.x * 0.5 + pad
