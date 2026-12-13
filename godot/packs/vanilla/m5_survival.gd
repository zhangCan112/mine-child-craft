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
const _GOLDEN_APPLE := &"minecraft:golden_apple"
const _HERO := &"minecraft:hero_of_the_village"
const _CURE_TICKS := 1200
const _GOLEM_HEAL := 25.0
const _TRADE_LEVEL_XP: Array = [0, 10, 70, 150, 250]

static func on_use_entity(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if player == null or entity == null or entity.def == null:
		return false
	var id := entity.def.id
	if id == _IRON_GOLEM and _heal_golem(player, entity, stack):
		return true
	if id == _ZOMBIE_VILLAGER and _start_cure(player, entity, stack):
		return true
	if id == _VILLAGER or id == _TRADER:
		return try_trade_entity(player, entity)
	if _Eco.try_bucket_mob(player, entity, stack):
		return true
	if _Eco.try_leash(player, entity, stack):
		return true
	if _feed_or_tame(player, entity, stack):
		return true
	if bool(entity.data.get("tamed", false)) and not _RIDEABLES.has(id):
		entity.data["sitting"] = not bool(entity.data.get("sitting", false))
		return true
	if _RIDEABLES.has(id) and player.vehicle == null:
		return player.mount(entity)
	return false

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, player, tool)):
		return true
	if state == null or state.is_air() or Mc.world == null:
		return false
	if _Eco.try_harvest_hive(pos, state, player, tool):
		return true
	if String(state.def_id).ends_with("_bed"):
		return _sleep(pos, player)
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
	return false

static func on_random_tick(pos: Vector3i, state: McBlockState, prev: Callable) -> void:
	if prev.is_valid():
		prev.call(pos, state)
	if state == null or state.is_air() or Mc.world == null:
		return
	_Eco.on_bamboo_random_tick(pos, state)
	_Eco.on_turtle_egg_random_tick(pos, state)
	_grow_crop(pos, state)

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

static func try_trade_entity(player: McPlayer, entity: McEntity) -> bool:
	if player == null or entity == null or entity.def == null:
		return false
	var profession := String(entity.data.get("profession", "farmer"))
	var level := clampi(int(entity.data.get("level", 1)), 1, _TRADE_LEVEL_XP.size())
	if entity.def.id == _TRADER:
		profession = "wandering_trader"
		level = 1
	var uses := maxi(int(entity.data.get("trade_uses", 0)), 0)
	var inv := player.inventory
	for t_v: Variant in _trades_for(profession, level):
		if not (t_v is Dictionary):
			continue
		var trade: Dictionary = t_v
		if uses >= int(trade.get("max_uses", 1)):
			continue
		var buy_v: Variant = trade.get("buy", null)
		var sell_v: Variant = trade.get("sell", null)
		if not (buy_v is Array) or not (sell_v is Array) \
				or (buy_v as Array).size() < 2 or (sell_v as Array).size() < 2:
			continue
		var buy: Array = buy_v
		var sell: Array = sell_v
		var buy_id := StringName(String(buy[0]))
		var sell_id := StringName(String(sell[0]))
		var sell_n := int(sell[1])
		var buy_n := maxi(int(buy[1]) - _hero_discount(player, int(buy[1])), 1)
		if inv.count_of(buy_id) < buy_n or not _room_for(inv, sell_id, sell_n):
			continue
		if inv.remove(buy_id, buy_n) != buy_n:
			continue
		if inv.add(Mc.items.stack(sell_id, sell_n)) > 0:
			inv.add(Mc.items.stack(buy_id, buy_n))
			continue
		uses += 1
		var xp := maxi(int(entity.data.get("trade_xp", 0)), 0) \
			+ maxi(int(trade.get("xp", 0)), 0)
		entity.data["trade_uses"] = uses
		entity.data["trade_xp"] = xp
		entity.data["level"] = _trade_level_up(level, xp)
		return true
	return false

static func _trades_for(profession: String, level: int) -> Array:
	var table_v: Variant = _rule(&"villager_trades")
	if not (table_v is Dictionary):
		return []
	var prof_v: Variant = (table_v as Dictionary).get(profession, null)
	if not (prof_v is Dictionary):
		return []
	var lv_v: Variant = (prof_v as Dictionary).get(str(level), null)
	return lv_v if lv_v is Array else []

static func _hero_discount(player: McPlayer, price: int) -> int:
	for eff_v: Variant in player.get_effects():
		if not (eff_v is Dictionary):
			continue
		var eff := eff_v as Dictionary
		if StringName(String(eff.get("id", ""))) != _HERO:
			continue
		var table_v: Variant = _rule(&"status_effects")
		if not (table_v is Dictionary):
			return 0
		var def_v: Variant = (table_v as Dictionary).get(String(_HERO), null)
		if not (def_v is Dictionary):
			return 0
		return int(floor(float(price) * float((def_v as Dictionary).get("trade_discount", 0.0))))
	return 0

static func _room_for(inv: McInventory, sell_id: StringName, sell_n: int) -> bool:
	var cap := 64
	var idef_v: Variant = Mc.items.get_def(sell_id)
	if idef_v is McItemDef and (idef_v as McItemDef).max_stack > 0:
		cap = (idef_v as McItemDef).max_stack
	var room := 0
	for i in range(inv.size):
		var s := inv.get_slot(i)
		if s == null or s.is_empty():
			room += cap
		elif s.item_id == sell_id:
			room += cap - mini(s.count, cap)
	return room >= sell_n

static func _trade_level_up(level: int, xp: int) -> int:
	var lv := level
	while lv < _TRADE_LEVEL_XP.size() and xp >= int(_TRADE_LEVEL_XP[lv]):
		lv += 1
	return lv

static func _milk_bucket(player: McPlayer, stack: McStack) -> bool:
	for eff_v in player.get_effects():
		if eff_v is Dictionary:
			player.remove_effect(StringName(String((eff_v as Dictionary).get("id", ""))))
	_swap(player, stack, _BUCKET)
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

static func _sleep(pos: Vector3i, player: McPlayer) -> bool:
	if Mc.clock == null:
		return false
	var night := int(_rule(&"bed_sleep_night_start"))
	if night <= 0 or Mc.clock.time_of_day < night:
		return false
	Mc.world.set_block_data(pos, {"bed_spawn": true})
	Mc.clock.set_time_of_day(0)
	if player != null:
		Mc.events.emit(&"player_slept", [player, pos])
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
	_consume_held(player, stack)
	return true

static func _grow_crop(pos: Vector3i, state: McBlockState) -> void:
	var def := state.def()
	if def == null or not def.properties.has(&"age"):
		return
	var allowed: Array = def.properties[&"age"]
	if allowed.is_empty():
		return
	var age := int(state.get_prop(&"age"))
	if age >= int(allowed[allowed.size() - 1]):
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([pos.x, pos.y, pos.z, int(Mc.clock.tick_count)]) if Mc.clock != null \
		else hash([pos.x, pos.y, pos.z])
	if rng.randf() >= float(_rule(&"crop_growth_chance", 0.0)):
		return
	Mc.world.edit(pos, state.with({&"age": age + 1}), &"pack")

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
