extends RefCounted

const _AirState := preload("res://mc_engine/public/mc_block_state.gd")

const _GRASS := &"minecraft:grass_block"
const _DIRT := &"minecraft:dirt"
const _WATER := &"minecraft:water"
const _LAVA := &"minecraft:lava"
const _FIRE := &"minecraft:fire"
const _FLINT := &"minecraft:flint_and_steel"
const _SAPLING := &"minecraft:oak_sapling"
const _LOG := &"minecraft:oak_log"
const _LEAVES := &"minecraft:oak_leaves"
const _WOODEN_DOORS := &"minecraft:wooden_doors"
const _WOODEN_TRAPDOORS := &"minecraft:wooden_trapdoors"
const _FENCE_GATES := &"minecraft:fence_gates"
const _TNT := &"minecraft:tnt"
const _FALLING := &"minecraft:falling_block"

static func on_random_tick(pos: Vector3i, state: McBlockState) -> void:
	if state == null or state.is_air() or Mc.world == null:
		return
	if state.def_id == _GRASS:
		_grass_tick(pos)
	elif state.def_id == _SAPLING:
		_sapling_tick(pos)

static var _grav_tags_tick: int = -1
static var _grav_tags_cache: Array = []

static func on_neighbor_update(pos: Vector3i, state: McBlockState, _from_pos: Vector3i,
		_from_state: McBlockState) -> void:
	if state == null or state.is_air() or Mc.world == null or Mc.entities == null:
		return
	var def := state.def()
	if def == null or def.tags.is_empty():
		return
	var cur_tick := int(Mc.clock.tick_count) if Mc.clock != null else -1
	if cur_tick != _grav_tags_tick:
		_grav_tags_tick = cur_tick
		_grav_tags_cache = _tags(&"gravity_block_tags")
	if not _has_any_tag(def, _grav_tags_cache):
		return
	var below := Mc.world.get_block(pos + Vector3i(0, -1, 0))
	if not below.is_air() and not _replaceable(below):
		return
	Mc.world.edit(pos, _AirState.new(), &"pack")
	Mc.entities.spawn(_FALLING, Vector3(pos) + Vector3(0.5, 0.05, 0.5),
		{"block_id": state.def_id, "props": state.props.duplicate()})

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack) -> bool:
	if state == null or state.is_air() or Mc.world == null:
		return false
	var def := state.def()
	if def == null:
		return false
	if def.tags.has(_WOODEN_DOORS):
		return _toggle_door(state, pos)
	if def.tags.has(_WOODEN_TRAPDOORS) or def.tags.has(_FENCE_GATES):
		Mc.world.edit(pos, state.with({&"open": not bool(state.get_prop(&"open"))}), &"pack")
		return true
	if state.def_id == _TNT and _is_item(tool, _FLINT) and _prime_tnt(pos):
		_wear_tool(player, tool)
		return true
	return false

static func on_redstone_activate(pos: Vector3i, state: McBlockState, power: int, prev_power: int,
		prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, power, prev_power)):
		return true
	if state == null or state.is_air() or Mc.world == null or Mc.entities == null:
		return false
	if power <= 0 or prev_power > 0 or state.def_id != _TNT:
		return false
	return _prime_tnt(pos)

static func on_use_item(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if player == null or stack == null or stack.is_empty() or Mc.world == null:
		return false
	if stack.item_id == _FLINT:
		return _light_fire(player, stack, hit)
	if stack.item_id == &"minecraft:bucket":
		return _scoop(player, stack, hit)
	if stack.item_id == &"minecraft:water_bucket":
		return _pour(player, stack, hit, _WATER)
	if stack.item_id == &"minecraft:lava_bucket":
		return _pour(player, stack, hit, _LAVA)
	return false

static func _prime_tnt(pos: Vector3i) -> bool:
	if not Mc.world.edit(pos, _AirState.new(), &"pack"):
		return false
	Mc.entities.spawn(_TNT, Vector3(pos) + Vector3(0.5, 0.1, 0.5),
		{"fuse": int(_rule(&"tnt_fuse_ticks", 80)), "block_id": _TNT})
	_vibrate(pos, &"prime_fuse")
	return true

static func _vibrate(pos: Vector3i, kind: StringName) -> void:
	var table: Variant = _rule(&"vibration_frequencies", {})
	if not (table is Dictionary):
		return
	var freq := int((table as Dictionary).get(String(kind), 0))
	if freq > 0:
		Mc.events.emit(&"vibration", [pos, freq, null])

static func _toggle_door(state: McBlockState, pos: Vector3i) -> bool:
	var opened := not bool(state.get_prop(&"open"))
	var halves: Variant = state.def().properties.get(&"half", null)
	var stacked := halves is Array and (halves as Array).has(&"lower") \
		and (halves as Array).has(&"upper")
	var base := pos
	if stacked and str(state.get_prop(&"half")) == "upper":
		base = pos + Vector3i(0, -1, 0)
	var lower := Mc.world.get_block(base)
	if lower.def_id == state.def_id and str(lower.get_prop(&"half")) == "upper":
		return false
	Mc.world.edit(base, lower.with({&"open": opened}), &"pack")
	if stacked:
		var top_pos := base + Vector3i(0, 1, 0)
		var top := Mc.world.get_block(top_pos)
		if top.def_id == state.def_id and str(top.get_prop(&"half")) == "upper":
			Mc.world.edit(top_pos, top.with({&"open": opened}), &"pack")
	return true

static func _grass_tick(pos: Vector3i) -> void:
	var above := pos + Vector3i(0, 1, 0)
	var max_light := int(_rule(&"grass_decay_max_light", 4))
	if _opacity_at_least(above, 15) and _light_pair(above, max_light):
		Mc.world.edit(pos, Mc.blocks.state(_DIRT), &"pack")
		return
	var min_light := int(_rule(&"grass_spread_min_light", 9))
	if _light_at(above) < min_light:
		return
	_spread_from(pos, min_light)

static func _light_pair(pos: Vector3i, max_light: int) -> bool:
	return Mc.world.get_sky_light(pos) <= max_light \
		and Mc.world.get_block_light(pos) <= max_light

static func _spread_from(pos: Vector3i, min_light: int) -> void:
	if Mc.clock == null:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([pos.x, pos.y, pos.z, int(Mc.clock.tick_count)])
	var target := pos + Vector3i(rng.randi_range(-1, 1), rng.randi_range(-1, 3), rng.randi_range(-1, 1))
	var st := Mc.world.get_block(target)
	if st.is_air() or st.def_id != _DIRT:
		return
	var above_t := target + Vector3i(0, 1, 0)
	var ast := Mc.world.get_block(above_t)
	if ast != null and not ast.is_air():
		var ad := ast.def()
		if ad != null and (ad.is_fluid or ad.light_opacity >= 15):
			return
	if _light_at(above_t) < min_light:
		return
	Mc.world.edit(target, Mc.blocks.state(_GRASS), &"pack")

static func _sapling_tick(pos: Vector3i) -> void:
	if Mc.clock == null:
		return
	if _light_at(pos + Vector3i(0, 1, 0)) < int(_rule(&"grass_spread_min_light", 9)):
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([pos.x, pos.y, pos.z, int(Mc.clock.tick_count)])
	if rng.randf() >= float(_rule(&"sapling_grow_chance", 0.0)):
		return
	_grow_oak(pos, rng)

static func _grow_oak(pos: Vector3i, rng: RandomNumberGenerator) -> void:
	var h := rng.randi_range(4, 6)
	var log_b := Mc.blocks.state(_LOG)
	var leaf_b := Mc.blocks.state(_LEAVES)
	for i in range(h):
		var st := Mc.world.get_block(pos + Vector3i(0, i, 0))
		if not (st.is_air() or _replaceable(st) or st.def_id == _SAPLING):
			return
	for i in range(h):
		Mc.world.edit(pos + Vector3i(0, i, 0), log_b, &"pack")
	for layer: Array in [[h - 2, 2], [h - 1, 2], [h, 1]]:
		_leaf_ring(pos, int(layer[0]), int(layer[1]), leaf_b)
	for d: Vector2i in [Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 0), Vector2i(-1, 0)]:
		_leaf_at(pos + Vector3i(d.x, h + 1, d.y), leaf_b)

static func _leaf_ring(base: Vector3i, dy: int, r: int, leaf_b: McBlockState) -> void:
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			if dx == 0 and dz == 0:
				continue
			if r > 1 and absi(dx) == r and absi(dz) == r:
				continue
			_leaf_at(base + Vector3i(dx, dy, dz), leaf_b)

static func _leaf_at(pos: Vector3i, leaf_b: McBlockState) -> void:
	if Mc.world.get_block(pos).is_air():
		Mc.world.edit(pos, leaf_b, &"pack")

static func _light_fire(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if hit == null or hit.hit_kind != &"block":
		return false
	var place := hit.block_pos + _normal_of(hit)
	if not Mc.world.get_block(place).is_air():
		return false
	var below := Mc.world.get_block(place + Vector3i(0, -1, 0))
	var bdef := below.def()
	if bdef == null or (bdef as McBlockDef).hitbox != "full":
		return false
	Mc.world.edit(place, Mc.blocks.state(_FIRE), &"pack")
	_wear_tool(player, stack)
	return true

static func _scoop(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if hit == null or hit.hit_kind == &"none":
		return false
	var eye := player.eye_pos()
	var dir := hit.position - eye
	if dir.length() < 0.001:
		return false
	var fluid_hit := Mc.world.raycast(eye, dir.normalized(), _reach(), true)
	if fluid_hit == null or not fluid_hit.is_fluid:
		return false
	var pos := fluid_hit.block_pos
	if Mc.world.fluid_level(pos) != 8:
		return false
	var st := Mc.world.get_block(pos)
	var filled := &""
	if st.def_id == _WATER:
		filled = &"minecraft:water_bucket"
	elif st.def_id == _LAVA:
		filled = &"minecraft:lava_bucket"
	if filled == &"":
		return false
	Mc.world.edit(pos, _AirState.new(), &"pack")
	_swap(player, stack, filled)
	return true

static func _pour(player: McPlayer, stack: McStack, hit: McRayHit, fluid: StringName) -> bool:
	if hit == null or hit.hit_kind != &"block":
		return false
	var place := hit.block_pos + _normal_of(hit)
	var tgt := Mc.world.get_block(place)
	if not tgt.is_air() and not _replaceable(tgt):
		return false
	Mc.world.edit(place, Mc.blocks.state(fluid), &"pack")
	_swap(player, stack, &"minecraft:bucket")
	return true

static func _normal_of(hit: McRayHit) -> Vector3i:
	return Vector3i(int(hit.normal.x), int(hit.normal.y), int(hit.normal.z))

static func _swap(player: McPlayer, stack: McStack, next_id: StringName) -> void:
	var slot := player.selected_slot
	if stack.count > 1:
		player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
		player.inventory.add(Mc.items.stack(next_id, 1))
	else:
		player.inventory.set_slot(slot, Mc.items.stack(next_id, 1))

static func _wear_tool(player: McPlayer, tool: McStack) -> void:
	if player == null or tool == null or tool.is_empty() or not Mc.items.has(tool.item_id):
		return
	if String(player.get_meta(&"game_mode", "")) == "creative":
		return
	var idef := Mc.items.get_def(tool.item_id)
	if idef == null or idef.durability <= 0:
		return
	var lv := _ench_level(tool, &"unbreaking")
	if lv > 0:
		var rng := RandomNumberGenerator.new()
		rng.seed = hash([String(tool.item_id), int(tool.data.get("damage", 0)),
			int(Mc.clock.tick_count) if Mc.clock != null else 0, &"wear"])
		if rng.randf() >= 1.0 / float(lv + 1):
			return
	var data := tool.data.duplicate()
	data["damage"] = int(tool.data.get("damage", 0)) + 1
	player.inventory.set_slot(player.selected_slot,
		Mc.items.stack(tool.item_id, tool.count, data))

static func _ench_level(tool: McStack, ench: StringName) -> int:
	var v: Variant = tool.data.get("enchants", null)
	return int((v as Dictionary).get(ench, 0)) if v is Dictionary else 0

static func _is_item(stack: McStack, id: StringName) -> bool:
	return stack != null and not stack.is_empty() \
		and stack.item_id == id and Mc.items.has(id)

static func _replaceable(st: McBlockState) -> bool:
	var d := st.def()
	return d != null and (d as McBlockDef).is_replaceable

static func _opacity_at_least(pos: Vector3i, min_opacity: int) -> bool:
	var d := Mc.world.get_block(pos).def()
	return d != null and (d as McBlockDef).light_opacity >= min_opacity

static func _light_at(pos: Vector3i) -> int:
	return maxi(Mc.world.get_sky_light(pos), Mc.world.get_block_light(pos))

static func _rule(name: StringName, default: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, default) if cb.is_valid() else default

static func _tags(name: StringName) -> Array:
	var v: Variant = _rule(name, [])
	var out: Array = []
	if v is Array:
		out = v
	return out

static func _has_any_tag(def: McBlockDef, table: Array) -> bool:
	if def == null:
		return false
	for t_v: Variant in table:
		if def.tags.has(StringName(String(t_v))):
			return true
	return false

static func _reach() -> float:
	return float(_rule(&"reach_block", 4.5))
