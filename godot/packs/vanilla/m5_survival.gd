extends RefCounted

const _Stack := preload("res://mc_engine/public/mc_stack.gd")
const _Eco := preload("res://packs/vanilla/m8_ecology.gd")

const _RIDEABLES: Array[StringName] = [&"minecraft:horse", &"minecraft:donkey"]
const _MILKABLE: Array[StringName] = [&"minecraft:cow", &"minecraft:mooshroom", &"minecraft:goat"]
const _BONE_MEAL := &"minecraft:bone_meal"
const _NOTE_BLOCK := &"minecraft:note_block"
const _BUCKET := &"minecraft:bucket"
const _MILK_BUCKET := &"minecraft:milk_bucket"
const _BOWL := &"minecraft:bowl"
const _MUSHROOM_STEW := &"minecraft:mushroom_stew"
const _SHEARS := &"minecraft:shears"
const _BRUSH := &"minecraft:brush"
const _SADDLE := &"minecraft:saddle"
const _WHITE_WOOL := &"minecraft:white_wool"
const _RED_MUSHROOM := &"minecraft:red_mushroom"
const _ARMADILLO_SCUTE := &"minecraft:armadillo_scute"
const _SADDLE_BONES: Array[String] = ["Saddle", "Bridle", "ReinsL", "ReinsR"]
const _IRON_GOLEM := &"minecraft:iron_golem"
const _ZOMBIE_VILLAGER := &"minecraft:zombie_villager"
const _VILLAGER := &"minecraft:villager"
const _TRADER := &"minecraft:wandering_trader"
const _IRON_INGOT := &"minecraft:iron_ingot"
const _FLINT_AND_STEEL := &"minecraft:flint_and_steel"
const _CART_FUEL_TAG := &"minecraft:furnace_minecart_fuel"
const _GOLDEN_APPLE := &"minecraft:golden_apple"
const _WATER := &"minecraft:water"
const _GLASS_BOTTLE := &"minecraft:glass_bottle"
const _SPLASH_POTION := &"minecraft:splash_potion"
const _CURE_TICKS := 1200
const _GOLEM_HEAL := 25.0

static func on_use_entity(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if player == null or entity == null or entity.def == null:
		return false
	var id := entity.def.id
	if id == _IRON_GOLEM and _heal_golem(player, entity, stack):
		return true
	if id == _ZOMBIE_VILLAGER and _start_cure(player, entity, stack):
		return true
	if id == _VILLAGER or id == _TRADER:
		return open_trade_screen(player, entity)
	if _Eco.try_bucket_mob(player, entity, stack):
		return true
	if _Eco.try_leash(player, entity, stack):
		return true
	if _feed_or_tame(player, entity, stack):
		return true
	if bool(entity.data.get("tamed", false)) and not _RIDEABLES.has(id):
		entity.data["sitting"] = not bool(entity.data.get("sitting", false))
		return true
	if entity.def.physics_kind == &"rail":
		return _use_cart(player, entity, stack)
	if _RIDEABLES.has(id) and player.vehicle == null:
		return player.mount(entity)
	return false

static func _use_cart(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	var id := String(entity.def.id)
	var kinds_v: Variant = _rule(&"redstone_minecarts", {})
	if not (kinds_v is Dictionary) or not (kinds_v as Dictionary).has(id):
		return false
	var containers_v: Variant = _rule(&"entity_containers", {})
	if containers_v is Dictionary and (containers_v as Dictionary).has(id):
		return false
	var spec: Variant = (kinds_v as Dictionary)[id]
	var kind := String((spec as Dictionary).get("kind", "plain")) if spec is Dictionary else "plain"
	if stack != null and not stack.is_empty():
		if kind == "furnace" and _fuel_cart(player, entity, stack):
			return true
		if kind == "tnt" and stack.item_id == _FLINT_AND_STEEL:
			var fuse := int(_rule(&"tnt_minecart_fuse_ticks", 0))
			if fuse > 0 and not entity.data.has("fuse"):
				entity.data["fuse"] = fuse
				_wear_tool(player, stack)
				return true
	return _mount_cart(player, entity) if kind == "plain" else false

static func _mount_cart(player: McPlayer, entity: McEntity) -> bool:
	var rider_v: Variant = entity.data.get("rider", null)
	if player.vehicle != null or is_instance_valid(rider_v):
		return false
	return player.mount(entity)

static func _fuel_cart(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if not Mc.items.in_tag(_CART_FUEL_TAG).has(stack.item_id):
		return false
	var add := int(_rule(&"furnace_minecart_fuel_ticks", 0))
	if add <= 0:
		return false
	var cap := int(_rule(&"furnace_minecart_fuel_max", 0))
	var fuel := int(entity.data.get("fuel", 0)) + add
	entity.data["fuel"] = mini(fuel, cap) if cap > 0 else fuel
	var fwd := -player.global_transform.basis.z
	entity.data["facing"] = Vector3(fwd.x, float(0), fwd.z)
	_consume_held(player, stack)
	return true

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, player, tool)):
		return true
	if state == null or state.is_air() or Mc.world == null:
		return false
	if _Eco.try_harvest_hive(pos, state, player, tool):
		return true
	if _till(player, pos, state, tool):
		return true
	if state.def_id == _NOTE_BLOCK:
		return _tune_note(pos)
	return false

static func on_use_item(player: McPlayer, stack: McStack, hit: McRayHit,
		prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(player, stack, hit)):
		return true
	if player == null or stack == null or stack.is_empty():
		return false
	if _Eco.try_release_bucket(player, stack, hit):
		return true
	if stack.item_id == _MILK_BUCKET:
		return _milk_bucket(player, stack)
	if stack.item_id == _BONE_MEAL:
		return _bone_meal(player, stack, hit)
	if stack.item_id == _GLASS_BOTTLE:
		return _fill_bottle(player, stack, hit)
	if stack.item_id == _SPLASH_POTION:
		return _throw_splash(player, stack, hit)
	return false

static func on_random_tick(pos: Vector3i, state: McBlockState, prev: Callable) -> void:
	if prev.is_valid():
		prev.call(pos, state)
	if state == null or state.is_air() or Mc.world == null:
		return
	_Eco.on_bamboo_random_tick(pos, state)
	_Eco.on_turtle_egg_random_tick(pos, state)

static func _feed_or_tame(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if stack == null or stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	var id := entity.def.id
	var held := String(stack.item_id)
	var baby := bool(entity.data.get("baby", false))
	if held == String(_BUCKET) and _MILKABLE.has(id) and not baby:
		_swap(player, stack, _MILK_BUCKET)
		return true
	if held == String(_BOWL) and id == &"minecraft:mooshroom" and not baby:
		_swap(player, stack, _MUSHROOM_STEW)
		return true
	if held == String(_SHEARS) and not baby \
			and not bool(entity.data.get("sheared", false)):
		if id == &"minecraft:sheep":
			entity.data["sheared"] = true
			_set_bones_hidden(entity, "wool*")
			_drop_item(entity, _WHITE_WOOL, entity.rng.randi_range(1, 3))
			return true
		if id == &"minecraft:mooshroom":
			entity.data["sheared"] = true
			_set_bones_hidden(entity, "mushrooms_body")
			_drop_item(entity, _RED_MUSHROOM, 5)
			return true
	if held == String(_BRUSH) and id == &"minecraft:armadillo" and not baby:
		_drop_item(entity, _ARMADILLO_SCUTE, 1)
		return true
	if held == String(_SADDLE) and _RIDEABLES.has(id) and not baby \
			and bool(entity.data.get("tamed", false)) \
			and not bool(entity.data.get("saddled", false)):
		_consume_held(player, stack)
		entity.data["saddled"] = true
		entity.data["require_saddle"] = false
		_set_saddle_bones(entity)
		return true
	if not bool(entity.data.get("tamed", false)) and _tame_items(id).has(held):
		_consume_held(player, stack)
		if entity.rng.randf() < _tame_chance(id):
			entity.data["tamed"] = true
			entity.data["owner"] = player
			entity.data["sitting"] = false
			entity.data["persistent"] = true
			if id == &"minecraft:wolf":
				entity.data["max_health"] = 40.0
				entity.heal(40.0)
		return true
	var tick := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if _breed_foods(id).has(held):
		if bool(entity.data.get("tamed", false)) \
				and entity.health < _max_hp_of(entity):
			_consume_held(player, stack)
			entity.heal(4.0)
			return true
		if baby or tick < int(entity.data.get("breed_cd_until", 0)) \
				or tick < int(entity.data.get("love_until", 0)):
			return false
		_consume_held(player, stack)
		var love := int(_rule(&"breed_love_ticks"))
		entity.data["love_until"] = tick + love
		entity.data["love"] = love
		entity.data["persistent"] = true
		return true
	return false

static func _max_hp_of(entity: McEntity) -> float:
	var v: Variant = entity.data.get("max_health", 0)
	if (v is float or v is int) and float(v) > 0.0:
		return float(v)
	if entity.def == null:
		return 0.0
	return entity.def.max_health

static func _heal_golem(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if stack == null or stack.is_empty() \
			or StringName(String(stack.item_id)) != _IRON_INGOT:
		return false
	if entity.health >= _max_hp_of(entity):
		return false
	_consume_held(player, stack)
	entity.heal(_GOLEM_HEAL)
	return true

static func _start_cure(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if stack == null or stack.is_empty() \
			or StringName(String(stack.item_id)) != _GOLDEN_APPLE:
		return false
	if entity.data.has("curing_until") or bool(entity.data.get("cured", false)):
		return false
	if Mc.clock == null:
		return false
	_consume_held(player, stack)
	entity.data["curing_until"] = int(Mc.clock.tick_count) + _CURE_TICKS
	return true

static func open_trade_screen(player: McPlayer, entity: McEntity) -> bool:
	if player == null or entity == null or Mc.hud == null:
		return false
	var packed: PackedScene = load("res://mc_engine/public/hud/trade_base.tscn")
	if packed == null:
		return false
	var screen: Control = packed.instantiate()
	if not screen.has_method("bind"):
		screen.free()
		return false
	screen.bind(entity)
	return Mc.hud.open(screen, true) != null

static func _milk_bucket(player: McPlayer, stack: McStack) -> bool:
	for eff_v in player.get_effects():
		if eff_v is Dictionary:
			player.remove_effect(StringName(String((eff_v as Dictionary).get("id", ""))))
	_swap(player, stack, _BUCKET)
	if Mc.audio != null:
		Mc.audio.play(&"entity.generic.drink", player.global_position)
	return true

static func _set_bones_hidden(entity: McEntity, pattern: String) -> void:
	for n in entity.find_children(pattern, "", true, false):
		if n is Node3D:
			(n as Node3D).visible = false

static func _set_saddle_bones(entity: McEntity) -> void:
	for bone in _SADDLE_BONES:
		var n := entity.find_child(bone, true, false)
		if n is Node3D:
			(n as Node3D).visible = true

static func _drop_item(entity: McEntity, id: StringName, count: int) -> void:
	if count <= 0 or not Mc.items.has(id):
		return
	var hb := 1.0
	if entity.def != null:
		hb = maxf(entity.def.hitbox.y * 0.5, 0.5)
	Mc.entities.spawn(&"mc:item",
		entity.global_position + Vector3(0, hb, 0),
		{"stack": {"item_id": id, "count": count, "data": {}}})

static func _till(player: McPlayer, pos: Vector3i, state: McBlockState,
		tool: McStack) -> bool:
	if player == null or tool == null or tool.is_empty() or not Mc.items.has(tool.item_id) \
			or not Mc.world.get_block(pos + Vector3i(0, 1, 0)).is_air():
		return false
	var t: Dictionary = (Mc.items.get_def(tool.item_id) as McItemDef).tool
	if String(t.get("type", "")) != "hoe":
		return false
	var table_v: Variant = _rule(&"tillable_blocks", {})
	if not (table_v is Dictionary):
		return false
	var far := StringName(String((table_v as Dictionary).get(String(state.def_id), "")))
	if far == &"" or not Mc.blocks.has(far):
		return false
	var props := {}
	if (Mc.blocks.get_def(far) as McBlockDef).properties.has(&"moisture"):
		props[&"moisture"] = 7 if _hydrated(pos) else 0
	Mc.world.edit(pos, Mc.blocks.state(far, props), &"pack")
	_wear_tool(player, tool)
	if Mc.audio != null:
		Mc.audio.play(&"block.grass.dig", Vector3(pos) + Vector3(0.5, 1.0, 0.5))
	return true

static func _ench_level(stack: McStack, ench: StringName) -> int:
	var v: Variant = stack.data.get("enchants", null)
	return int((v as Dictionary).get(ench, 0)) if v is Dictionary else 0

static func _unbroken(tool: McStack) -> bool:
	var lv := _ench_level(tool, &"unbreaking")
	if lv <= 0:
		return true
	var rng := RandomNumberGenerator.new()
	var tick := int(Mc.clock.tick_count) if Mc.clock != null else 0
	rng.seed = hash([String(tool.item_id), int(tool.data.get("damage", 0)), tick, &"wear"])
	return rng.randf() < 1.0 / float(lv + 1)

static func _wear_tool(player: McPlayer, tool: McStack) -> void:
	if player == null or tool == null or tool.is_empty() or not Mc.items.has(tool.item_id):
		return
	var idef := Mc.items.get_def(tool.item_id)
	if idef == null or idef.durability <= 0 or not _unbroken(tool):
		return
	var dmg := int(tool.data.get("damage", 0)) + 1
	if dmg >= idef.durability:
		player.inventory.set_slot(player.selected_slot, _Stack.new())
		return
	var data := tool.data.duplicate()
	data["damage"] = dmg
	player.inventory.set_slot(player.selected_slot,
		Mc.items.stack(tool.item_id, tool.count, data))

static func _hydrated(pos: Vector3i) -> bool:
	for dx in range(-4, 5):
		for dz in range(-4, 5):
			for dy in range(2):
				var p := pos + Vector3i(dx, dy, dz)
				if Mc.world.fluid_level(p) > 0 and Mc.world.get_block(p).def_id == _WATER:
					return true
	return false

static func _fill_bottle(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if hit == null or not hit.is_fluid or Mc.world.fluid_level(hit.block_pos) != 8 \
			or Mc.world.get_block(hit.block_pos).def_id != _WATER:
		return false
	var water := Mc.items.stack(&"minecraft:potion", 1, {"potion": "water"})
	if water.is_empty():
		return false
	var slot := player.selected_slot
	player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
	if player.inventory.add(water) > 0:
		player.inventory.set_slot(slot, stack)
		return false
	if Mc.audio != null:
		Mc.audio.play(&"entity.generic.drink", player.global_position)
	return true

static func _throw_splash(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if Mc.entities == null or hit == null:
		return false
	var payload := {"owner": player, "damage": 0.0,
		"splash_radius": _rule(&"potion_splash_radius", 0.0)}
	var fx: Variant = stack.data.get("effects", [])
	if fx is Array and not (fx as Array).is_empty():
		payload["effects"] = (fx as Array).duplicate(true)
	var dir: Vector3 = hit.position - player.eye_pos()
	if dir.length_squared() < 0.0001:
		dir = Vector3.FORWARD
	dir = dir.normalized()
	var sp := float(_rule(&"potion_speed", 0.0))
	var p := Mc.entities.spawn(_SPLASH_POTION, player.eye_pos() + dir * 0.5, payload)
	if p == null:
		return false
	p.launch(dir * sp)
	_consume_held(player, stack)
	return true

static func _tune_note(pos: Vector3i) -> bool:
	var cur := int(Mc.world.get_block_data(pos).get("note", 0))
	Mc.world.set_block_data(pos, {"note": (cur + 1) % 25})
	return true

static func _bone_meal(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if Mc.world == null or hit == null or hit.hit_kind != &"block" or hit.block == null:
		return false
	var st := hit.block as McBlockState
	var def := st.def()
	if def == null or not def.properties.has(&"age"):
		return false
	var allowed: Array = def.properties[&"age"]
	if allowed.is_empty():
		return false
	var age := int(st.get_prop(&"age"))
	if age >= int(allowed[allowed.size() - 1]):
		return false
	Mc.world.edit(hit.block_pos, st.with({&"age": age + 1}), &"pack")
	var data := Mc.world.get_block_data(hit.block_pos)
	data[&"age"] = age + 1
	Mc.world.set_block_data(hit.block_pos, data)
	_consume_held(player, stack)
	return true

static func _consume_held(player: McPlayer, stack: McStack) -> void:
	var slot := player.selected_slot
	if stack.count > 1:
		player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
	else:
		player.inventory.set_slot(slot, _Stack.new())

static func _swap(player: McPlayer, stack: McStack, next_id: StringName) -> void:
	var slot := player.selected_slot
	if stack.count > 1:
		player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
		player.inventory.add(Mc.items.stack(next_id, 1))
	else:
		player.inventory.set_slot(slot, Mc.items.stack(next_id, 1))

static func _tame_table(id: StringName) -> Dictionary:
	var v: Variant = _rule(&"tame_foods")
	if not (v is Dictionary):
		return {}
	var spec_v: Variant = (v as Dictionary).get(String(id), null)
	return spec_v if spec_v is Dictionary else {}

static func _tame_items(id: StringName) -> Array:
	var v: Variant = _tame_table(id).get("items", null)
	return v if v is Array else []

static func _tame_chance(id: StringName) -> float:
	return float(_tame_table(id).get("chance", 0))

static func _breed_foods(id: StringName) -> Array:
	var v: Variant = _rule(&"breed_foods")
	if not (v is Dictionary):
		return []
	var list_v: Variant = (v as Dictionary).get(String(id), null)
	return list_v if list_v is Array else []

static func _rule(name: StringName, default: Variant = null) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, default) if cb.is_valid() else default
