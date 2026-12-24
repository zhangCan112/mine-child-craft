extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Enchant := preload("res://mc_engine/internal/enchant_engine.gd")

static func settle(world, pos: Vector3i, old: McBlockState, tool: McStack, cause: StringName,
		creative := false, drops_cb: Callable = Callable(), xp_cb: Callable = Callable()) -> Array:
	if creative:
		return []
	if cause == &"player_break" and creative_break(world):
		return []
	var drops: Variant = null
	var have := false
	if drops_cb.is_valid():
		drops = drops_cb.call(old, tool, cause)
		have = true
	elif Mc.hooks != null:
		var cb := Mc.hooks.get_hook(&"block_drops")
		if cb.is_valid():
			drops = cb.call(old, tool, cause)
			have = true
	if not have:
		drops = _default_drops(old)
	var out: Array = []
	if drops is Array:
		for d_v in drops:
			if not (d_v is McStack):
				continue
			var d: McStack = d_v
			if d.is_empty():
				continue
			out.append(d)
			world._ensure_rng()
			var e := Mc.entities.spawn(&"mc:item", _Topo.cell_center(pos), {
				"stack": {"item_id": d.item_id, "count": d.count, "data": d.data.duplicate()},
			})
			if e != null:
				e._v = Vector3(world._rng.randf_range(-0.1, 0.1), 0.2, world._rng.randf_range(-0.1, 0.1))
	var xcb: Callable = xp_cb
	if not xcb.is_valid() and Mc.hooks != null:
		xcb = Mc.hooks.get_hook(&"xp_reward")
	if xcb.is_valid():
		var xp := int(xcb.call({"block": pos, "state": old}, {"tool": tool}))
		if xp > 0:
			Mc.entities.spawn(&"mc:xp_orb", _Topo.cell_center(pos), {"value": xp})
	return out

static func _default_drops(old: McBlockState) -> Array:
	if old == null or old.is_air() or not Mc.items.has(old.def_id):
		return []
	return [Mc.items.stack(old.def_id, 1)]

static func creative_break(world) -> bool:
	if not world.has_meta(&"player_break_creative"):
		return false
	var mark_v: Variant = world.get_meta(&"player_break_creative")
	if not (mark_v is Array) or (mark_v as Array).size() != 2 or Mc.clock == null:
		return false
	var mark: Array = mark_v
	return bool(mark[0]) and int(Mc.clock.tick_count) - int(mark[1]) <= 1

static func apply_durability(player, tool: McStack, old: McBlockState, from_hit := false,
		creative := false) -> void:
	if creative:
		return
	if not from_hit:
		player._exhaust(&"mine")
		var def := old.def() if old != null else null
		if def == null or def.hardness <= 0:
			return
	if tool.is_empty() or not Mc.items.has(tool.item_id):
		return
	if player.inventory.get_slot(player.selected_slot) != tool:
		return
	var idef := Mc.items.get_def(tool.item_id) as McItemDef
	if idef.durability <= 0:
		return
	if not _Enchant.roll_durability(tool):
		return
	var dmg := int(tool.data.get("damage", 0)) + 1
	tool.data["damage"] = dmg
	if dmg < idef.durability:
		player.inventory.changed.emit()
	var snap := McStack.new()
	snap.item_id = tool.item_id
	snap.count = tool.count
	snap.data = tool.data.duplicate()
	Mc.events.emit(&"item_damaged", [player, snap, dmg])
	if dmg >= idef.durability:
		player.inventory.set_slot(player.selected_slot, McStack.new())
		Mc.events.emit(&"item_broke", [player, tool.item_id])
