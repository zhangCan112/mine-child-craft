extends RefCounted

const _Stack := preload("res://mc_engine/public/mc_stack.gd")

static func wear(player: McPlayer, tool: McStack, n := 1) -> void:
	if player == null or tool == null or tool.is_empty() or not Mc.items.has(tool.item_id) \
			or String(player.get_meta(&"game_mode", "")) == "creative":
		return
	var idef := Mc.items.get_def(tool.item_id)
	if idef == null or idef.durability <= 0 or not _unbroken(tool):
		return
	var dmg := int(tool.data.get("damage", 0)) + n
	var data := tool.data.duplicate()
	data["damage"] = dmg
	var snap := _Stack.new()
	snap.item_id = tool.item_id
	snap.count = tool.count
	snap.data = data
	var slot := player.selected_slot
	if dmg >= idef.durability:
		player.inventory.set_slot(slot, _Stack.new())
		Mc.events.emit(&"item_damaged", [player, snap, dmg])
		Mc.events.emit(&"item_broke", [player, tool.item_id])
		return
	player.inventory.set_slot(slot, Mc.items.stack(tool.item_id, tool.count, data))
	Mc.events.emit(&"item_damaged", [player, snap, dmg])

static func _unbroken(tool: McStack) -> bool:
	var lv := _ench_level(tool, &"unbreaking")
	if lv <= 0:
		return true
	var rng := RandomNumberGenerator.new()
	var tick := int(Mc.clock.tick_count) if Mc.clock != null else 0
	rng.seed = hash([String(tool.item_id), int(tool.data.get("damage", 0)), tick, &"wear"])
	return rng.randf() < 1.0 / float(lv + 1)

static func _ench_level(tool: McStack, ench: StringName) -> int:
	var v: Variant = tool.data.get("enchants", null)
	return int((v as Dictionary).get(ench, 0)) if v is Dictionary else 0
