extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func defs() -> Dictionary:
	var v: Variant = _Rule.value(&"enchant_defs")
	return v if v is Dictionary else {}

static func level_of(stack: McStack, ench: StringName) -> int:
	var v: Variant = stack.data.get("enchants")
	if not (v is Dictionary):
		return 0
	return int((v as Dictionary).get(ench, 0))

static func category_of(stack: McStack) -> String:
	if not Mc.items.has(stack.item_id):
		return ""
	var idef := Mc.items.get_def(stack.item_id)
	return String(idef.tool.get("type", ""))

static func is_curse(table: Dictionary, ench: StringName) -> bool:
	return table.has(ench) and bool((table[ench] as Dictionary).get("curse", false))

static func cat_ok(table: Dictionary, ench: StringName, cat: String) -> bool:
	if not table.has(ench) or cat == "":
		return false
	for t_v: Variant in (table[ench] as Dictionary).get("applies_to", []):
		if String(t_v) == cat:
			return true
	return false

static func can_apply(stack: McStack, ench: StringName) -> bool:
	var table := defs()
	if not cat_ok(table, ench, category_of(stack)):
		return false
	var own_v: Variant = stack.data.get("enchants")
	if not (own_v is Dictionary):
		return true
	for other_v: Variant in (own_v as Dictionary).keys():
		if StringName(String(other_v)) in _conflicts_of(table, ench):
			return false
	return true

static func offers(stack: McStack, bookshelves: int, seed_v: int) -> Array[Dictionary]:
	var table := defs()
	if table.is_empty():
		return []
	var shelves := clampi(bookshelves, 0, 15)
	var pool := _weighted_pool(stack, table)
	if pool.is_empty():
		return []
	var base := maxi(1, int(_Rule.value(&"enchant_cost_base")))
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v
	var out: Array[Dictionary] = []
	for i in 3:
		var first := _pick(pool, rng, [])
		if first == "":
			break
		var picked: Array[String] = [first]
		if i == 2 and shelves >= 8 and pool.size() >= 2:
			var second := _pick(pool, rng, _excluded_of(table, first))
			if second != "":
				picked.append(second)
		var enchants := {}
		for id_s: String in picked:
			var cap := maxi(1, int((table[id_s] as Dictionary).get("max_level", 1)))
			enchants[StringName(id_s)] = clampi(1 + int(shelves / float(4)) + i, 1, cap)
		out.append({
			"cost": base * (i * 2 + 2 + int(shelves / float(2))),
			"lapis": i + 1,
			"enchants": enchants,
		})
	return out

static func apply_offer(player: McPlayer, stack: McStack, offer: Dictionary) -> Dictionary:
	var cost := int(offer.get("cost", 0))
	var added_v: Variant = offer.get("enchants")
	if stack == null or stack.is_empty() or cost <= 0 \
			or not (added_v is Dictionary) or (added_v as Dictionary).is_empty():
		return {"ok": false, "result": null, "cost_levels": 0}
	if player == null or player.xp_level < cost:
		return {"ok": false, "result": null, "cost_levels": cost}
	var out := stack.with_count(stack.count)
	var merged := _merged_enchants(out, added_v as Dictionary)
	if merged.is_empty():
		return {"ok": false, "result": null, "cost_levels": cost}
	out.data["enchants"] = merged
	return {"ok": true, "result": out, "cost_levels": cost}

static func should_consume_durability(stack: McStack, rng: RandomNumberGenerator) -> bool:
	var lv := level_of(stack, &"unbreaking")
	if lv <= 0:
		return true
	return rng.randf() < 1.0 / float(lv + 1)

static func roll_durability(stack: McStack) -> bool:
	var lv := level_of(stack, &"unbreaking")
	if lv <= 0:
		return true
	var tick := int(Mc.clock.tick_count) if Mc.clock != null else 0
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([String(stack.item_id), int(stack.data.get("damage", 0)), tick])
	return rng.randf() < 1.0 / float(lv + 1)

static func _merged_enchants(stack: McStack, added: Dictionary) -> Dictionary:
	var table := defs()
	var merged := {}
	var own_v: Variant = stack.data.get("enchants")
	if own_v is Dictionary:
		for k_v: Variant in (own_v as Dictionary).keys():
			merged[StringName(String(k_v))] = int((own_v as Dictionary)[k_v])
	var cat := category_of(stack)
	for k_v: Variant in added.keys():
		var id := StringName(String(k_v))
		if not table.has(id) or not cat_ok(table, id, cat):
			continue
		if _conflicts_any(table, id, merged.keys()):
			continue
		var cap := maxi(1, int((table[id] as Dictionary).get("max_level", 1)))
		var lv := clampi(int(added[k_v]), 1, cap)
		merged[id] = maxi(int(merged.get(id, 0)), lv)
	return merged

static func _weighted_pool(stack: McStack, table: Dictionary) -> Array[Dictionary]:
	var pool: Array[Dictionary] = []
	for id_v: Variant in table.keys():
		var id := String(id_v)
		if can_apply(stack, StringName(id)):
			pool.append({"id": id, "weight": int((table[id_v] as Dictionary).get("weight", 1))})
	pool.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		if int(a["weight"]) != int(b["weight"]):
			return int(a["weight"]) > int(b["weight"])
		return String(a["id"]) < String(b["id"]))
	return pool

static func _pick(pool: Array[Dictionary], rng: RandomNumberGenerator,
		exclude: Array[String]) -> String:
	var total := 0
	for entry: Dictionary in pool:
		if String(entry["id"]) in exclude:
			continue
		total += maxi(1, int(entry["weight"]))
	if total <= 0:
		return ""
	var roll := rng.randi_range(1, total)
	for entry: Dictionary in pool:
		if String(entry["id"]) in exclude:
			continue
		roll -= maxi(1, int(entry["weight"]))
		if roll <= 0:
			return String(entry["id"])
	return ""

static func _excluded_of(table: Dictionary, ench: String) -> Array[String]:
	var out: Array[String] = [ench]
	out.append_array(_conflicts_of(table, StringName(ench)))
	return out

static func _conflicts_of(table: Dictionary, ench: StringName) -> Array[String]:
	var out: Array[String] = []
	if not table.has(ench):
		return out
	for c_v: Variant in (table[ench] as Dictionary).get("conflicts", []):
		out.append(String(c_v))
	return out

static func _conflicts_any(table: Dictionary, ench: StringName, ids: Array) -> bool:
	var conflicts := _conflicts_of(table, ench)
	if conflicts.is_empty():
		return false
	for other_v: Variant in ids:
		if StringName(String(other_v)) in conflicts:
			return true
	return false
