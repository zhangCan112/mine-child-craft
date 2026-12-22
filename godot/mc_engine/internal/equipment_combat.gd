extends RefCounted

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _ARMOR_FIRST := 16 * 2 + 4
const _BOOTS_INDEX := 4 - 1
const _BYPASS: Array[StringName] = [&"void", &"starvation", &"drowning", &"in_wall", &"magic"]
const _NO_ARMOR: Array[StringName] = [&"fall"]

static func armor_stats(inv: McInventory) -> Dictionary:
	var defense := float(0)
	var toughness := float(0)
	var epf := 0
	var feather := 0
	var slot := 0
	var table_v: Variant = Rule.value(&"armor_values")
	var table: Dictionary = table_v if table_v is Dictionary else {}
	for i in range(_ARMOR_FIRST, _ARMOR_FIRST + 4):
		var stack := inv.get_slot(i)
		if not (stack.is_empty() or table.is_empty()):
			var entry_v: Variant = table.get(stack.item_id, table.get(String(stack.item_id), null))
			if entry_v is Dictionary:
				var entry := entry_v as Dictionary
				defense += float(entry.get("defense", 0))
				toughness += float(entry.get("toughness", 0))
		var ench_v: Variant = stack.data.get("enchants", null) if not stack.is_empty() else null
		if ench_v is Dictionary:
			epf += int((ench_v as Dictionary).get("protection", 0))
			if slot == _BOOTS_INDEX:
				feather += int((ench_v as Dictionary).get("feather_falling", 0))
		slot += 1
	return {"defense": defense, "toughness": toughness, "epf": epf, "feather": feather}

static func kind_bypasses(kind: StringName) -> bool:
	return _BYPASS.has(kind)

static func skips_armor(kind: StringName) -> bool:
	return _NO_ARMOR.has(kind)

static func reduce_damage(amount: float, defense: float, toughness: float, epf: int,
		kind: StringName) -> float:
	if _BYPASS.has(kind):
		return amount
	var after_armor := amount
	if not _NO_ARMOR.has(kind):
		var eff := clampf(defense - amount / (2 + toughness / 4), defense / float(4 + 1), 20)
		after_armor = amount * (1.0 - eff / float(20 + 4 + 1))
	var epf_cap := mini(epf, 20)
	return after_armor * (1.0 - float(epf_cap) / float(20 + 4 + 1))

static func is_shield_blocking(look_dir: Vector3, attacker_pos: Vector3,
		defender_pos: Vector3, blocking: bool) -> bool:
	if not blocking:
		return false
	var arc := float(Rule.value(&"shield_block_arc_deg"))
	var to_attacker := (attacker_pos - defender_pos).normalized()
	return to_attacker.dot(look_dir.normalized()) >= cos(deg_to_rad(arc))

static func bow_power(charge_ticks: int) -> float:
	var draw := float(Rule.value(&"bow_draw_ticks"))
	if draw <= 0:
		return 0
	var f := clampf(float(charge_ticks) / draw, 0, 1.0)
	return minf((f * f + f * 2) / 3, 1.0)

static func sweep_targets(attacker: Node3D, primary: Node3D, radius: float) -> Array:
	if attacker == null or primary == null or radius <= 0:
		return []
	var layers := McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER
	var out: Array = []
	for t_v in Mc.entities.overlap(primary.global_position, radius, layers):
		var t := t_v as Node3D
		if t == null or not is_instance_valid(t) or t == attacker or t == primary:
			continue
		if not t.has_method("damage") or t.get("health") == null:
			continue
		if float(t.get("health")) <= 0:
			continue
		out.append(t)
	return out
