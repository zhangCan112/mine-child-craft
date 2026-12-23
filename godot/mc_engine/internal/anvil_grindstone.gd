extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Enchant := preload("res://mc_engine/internal/enchant_engine.gd")

static func anvil_preview(left: McStack, right: McStack, new_name: String = "") -> Dictionary:
	if left == null or left.is_empty() or not Mc.items.has(left.item_id):
		return {"ok": false, "result": null, "cost": 0, "too_expensive": false}
	var out := left.with_count(left.count)
	var cost := 0
	if new_name != "" and new_name != String(out.data.get("custom_name", "")):
		out.data["custom_name"] = new_name
		cost += int(_Rule.value(&"anvil_rename_cost"))
	var right_stack: McStack = null if right == null or right.is_empty() else right
	cost += _repair_durability(out, right_stack)
	cost += _merge_enchants(out, right_stack)
	if cost <= 0:
		return {"ok": false, "result": null, "cost": 0, "too_expensive": false}
	var prior := maxi(_prior_of(left), _prior_of(right_stack))
	out.data["prior_work_cost"] = prior + 1
	if prior > 0:
		cost += (1 << prior) - 1
	var cap := int(_Rule.value(&"anvil_max_cost"))
	if cap > 0 and cost > cap:
		return {"ok": false, "result": out, "cost": cost, "too_expensive": true}
	return {"ok": true, "result": out, "cost": cost, "too_expensive": false}

static func anvil_apply(player: McPlayer, left: McStack, right: McStack,
		new_name: String = "") -> Dictionary:
	var pre := anvil_preview(left, right, new_name)
	var cost := int(pre["cost"])
	pre["cost_levels"] = cost
	if not bool(pre["ok"]):
		return pre
	if player == null or player.xp_level < cost:
		pre["ok"] = false
		pre["result"] = null
	return pre

static func grindstone_preview(a: McStack, b: McStack) -> Dictionary:
	if a == null or a.is_empty() or not Mc.items.has(a.item_id):
		return {"ok": false, "result": null, "xp": 0}
	var idef := Mc.items.get_def(a.item_id)
	var second: McStack = null if b == null or b.is_empty() else b
	if second != null and second.item_id == a.item_id and idef.durability > 0:
		return _grind_pair(a, second, idef.durability)
	return _grind_single(a)

static func _repair_durability(out: McStack, right: McStack) -> int:
	if right == null or right.item_id != out.item_id:
		return 0
	var idef := Mc.items.get_def(out.item_id)
	var max_dur := idef.durability
	if max_dur <= 0:
		return 0
	var had := _remaining_of(out, max_dur)
	var bonus := int(float(max_dur) * float(3) / float(20 + 4 + 1))
	var now := mini(max_dur, had + _remaining_of(right, max_dur) + bonus)
	if now <= had:
		return 0
	out.data["damage"] = maxi(0, max_dur - now)
	return maxi(1, int(_Rule.value(&"enchant_cost_base")) * 2)

static func _merge_enchants(out: McStack, right: McStack) -> int:
	var source := _book_of(right)
	if source.is_empty() and right != null and right.item_id == out.item_id:
		var rv: Variant = right.data.get("enchants")
		if rv is Dictionary:
			source = rv as Dictionary
	if source.is_empty():
		return 0
	var table := _Enchant.defs()
	var cat := _Enchant.category_of(out)
	var enchants := {}
	var own_v: Variant = out.data.get("enchants")
	if own_v is Dictionary:
		for k_v: Variant in (own_v as Dictionary).keys():
			enchants[StringName(String(k_v))] = int((own_v as Dictionary)[k_v])
	var levels := 0
	for k_v: Variant in source.keys():
		var id := StringName(String(k_v))
		var lv := maxi(1, int(source[k_v]))
		var known := table.has(id)
		if known and not _Enchant.cat_ok(table, id, cat):
			continue
		if enchants.has(id):
			var cur := int(enchants[id])
			lv = lv + 1 if lv == cur else maxi(lv, cur)
		if known:
			lv = clampi(lv, 1, maxi(1, int((table[id] as Dictionary).get("max_level", 1))))
		enchants[id] = lv
		levels += lv
	if levels <= 0:
		return 0
	out.data["enchants"] = enchants
	return levels * maxi(1, int(_Rule.value(&"enchant_cost_base")))

static func _grind_single(a: McStack) -> Dictionary:
	var xp := _removable_xp(a.data.get("enchants"))
	if xp <= 0:
		return {"ok": false, "result": null, "xp": 0}
	var out := a.with_count(1)
	_keep_curses(out, a.data.get("enchants"))
	return {"ok": true, "result": out, "xp": xp}

static func _grind_pair(a: McStack, b: McStack, max_dur: int) -> Dictionary:
	var xp := _removable_xp(a.data.get("enchants")) + _removable_xp(b.data.get("enchants"))
	var had := _remaining_of(a, max_dur)
	var bonus := int(float(max_dur) / float(20))
	var now := mini(max_dur, had + _remaining_of(b, max_dur) + bonus)
	if xp <= 0 and now <= had:
		return {"ok": false, "result": null, "xp": 0}
	var out := a.with_count(1)
	out.data["damage"] = maxi(0, max_dur - now)
	var curses := _curse_of(a.data.get("enchants"))
	curses.merge(_curse_of(b.data.get("enchants")), false)
	if curses.is_empty():
		out.data.erase("enchants")
	else:
		out.data["enchants"] = curses
	return {"ok": true, "result": out, "xp": xp}

static func _book_of(right: McStack) -> Dictionary:
	if right == null:
		return {}
	var v: Variant = right.data.get("stored_enchants")
	if not (v is Dictionary):
		return {}
	var out := {}
	for k_v: Variant in (v as Dictionary).keys():
		out[StringName(String(k_v))] = int((v as Dictionary)[k_v])
	return out

static func _prior_of(stack: McStack) -> int:
	if stack == null:
		return 0
	return maxi(0, int(stack.data.get("prior_work_cost", 0)))

static func _remaining_of(stack: McStack, max_dur: int) -> int:
	return clampi(max_dur - int(stack.data.get("damage", 0)), 0, max_dur)

static func _removable_xp(v: Variant) -> int:
	if not (v is Dictionary):
		return 0
	var table := _Enchant.defs()
	var total := 0
	for k_v: Variant in (v as Dictionary).keys():
		var id := StringName(String(k_v))
		if _Enchant.is_curse(table, id):
			continue
		total += maxi(0, int((v as Dictionary)[k_v]))
	return total

static func _curse_of(v: Variant) -> Dictionary:
	var out := {}
	if not (v is Dictionary):
		return out
	var table := _Enchant.defs()
	for k_v: Variant in (v as Dictionary).keys():
		var id := StringName(String(k_v))
		if _Enchant.is_curse(table, id):
			out[id] = int((v as Dictionary)[k_v])
	return out

static func _keep_curses(out: McStack, v: Variant) -> void:
	var curses := _curse_of(v)
	if curses.is_empty():
		out.data.erase("enchants")
	else:
		out.data["enchants"] = curses
