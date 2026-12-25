extends RefCounted

const _Air := preload("res://mc_engine/public/mc_block_state.gd")
const _Wear := preload("res://packs/vanilla/tool_wear.gd")

const MOB_TO_BUCKET: Dictionary = {
	&"minecraft:cod": &"minecraft:cod_bucket",
	&"minecraft:salmon": &"minecraft:salmon_bucket",
	&"minecraft:tropical_fish": &"minecraft:tropical_fish_bucket",
	&"minecraft:pufferfish": &"minecraft:pufferfish_bucket",
	&"minecraft:axolotl": &"minecraft:axolotl_bucket",
}
const BUCKET_TO_MOB: Dictionary = {
	&"minecraft:cod_bucket": &"minecraft:cod",
	&"minecraft:salmon_bucket": &"minecraft:salmon",
	&"minecraft:tropical_fish_bucket": &"minecraft:tropical_fish",
	&"minecraft:pufferfish_bucket": &"minecraft:pufferfish",
	&"minecraft:axolotl_bucket": &"minecraft:axolotl",
}

const _WATER_BUCKET := &"minecraft:water_bucket"
const _BUCKET := &"minecraft:bucket"
const _LEAD := &"minecraft:lead"
const _SHEARS := &"minecraft:shears"
const _GLASS_BOTTLE := &"minecraft:glass_bottle"
const _HONEY_BOTTLE := &"minecraft:honey_bottle"
const _HONEYCOMB := &"minecraft:honeycomb"
const _BEE_NEST := &"minecraft:bee_nest"
const _BEEHIVE := &"minecraft:beehive"
const _BAMBOO := &"minecraft:bamboo"
const _TURTLE := &"minecraft:turtle"
const _TURTLE_EGG := &"minecraft:turtle_egg"
const _SAND := &"minecraft:sand"
const _WATER := &"minecraft:water"
const _CREAKING := &"minecraft:creaking"
const _CREAKING_HEART := &"minecraft:creaking_heart"

const _UNLEASHABLE: Dictionary = {
	&"minecraft:iron_golem": true,
	&"minecraft:villager": true,
	&"minecraft:wandering_trader": true,
}
const _LEASH_CATEGORIES: Dictionary = {
	&"passive": true,
	&"neutral": true,
	&"aquatic": true,
}

const _HONEY_MAX := 5
const _BAMBOO_MAX := 12
const _BABY_TICKS := 24000
const _HIVE_COMB_LIFT := 1.2
const _EGG_BABY_LIFT := 0.1
const _RELEASE_LIFT := 0.2
const _LEASH_SNAP_DIST := 10.0
const _LEASH_PULL_DIST := 4.0
const _LEASH_TUG_DIST := 6.0
const _LEASH_TUG_FORCE := 3.0
const _HEART_BREAK_DAMAGE := 999.0

static func is_hive_id(id: StringName) -> bool:
	return id == _BEE_NEST or id == _BEEHIVE

static func try_bucket_mob(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if player == null or entity == null or entity.def == null \
			or stack == null or stack.is_empty():
		return false
	if StringName(String(stack.item_id)) != _WATER_BUCKET:
		return false
	var bucket_id_v: Variant = MOB_TO_BUCKET.get(entity.def.id, &"")
	if bucket_id_v == &"":
		return false
	var bucket := Mc.items.stack(StringName(bucket_id_v), 1, {"mob": _pack_meta(entity)})
	var slot := player.selected_slot
	if stack.count > 1:
		player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
		player.inventory.add(bucket)
	else:
		player.inventory.set_slot(slot, bucket)
	entity.data["no_loot"] = true
	entity.despawn(false)
	return true

static func try_release_bucket(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if player == null or stack == null or stack.is_empty() or hit == null or Mc.world == null:
		return false
	if hit.hit_kind != &"block":
		return false
	var mob_id: StringName = BUCKET_TO_MOB.get(StringName(String(stack.item_id)), &"")
	if mob_id == &"":
		return false
	var meta_v: Variant = stack.data.get("mob", null)
	var meta: Dictionary = meta_v if meta_v is Dictionary else {}
	var cell := hit.block_pos + _normal_cell(hit)
	var tgt := Mc.world.get_block(cell)
	if tgt == null or not (tgt.is_air() \
			or (tgt.def() != null and (tgt.def() as McBlockDef).is_fluid)):
		return false
	var payload := {"persistent": true}
	var hp := float(meta.get("health", 0.0))
	if hp > 0.0:
		payload["max_health"] = hp
	if meta.has("variant"):
		payload["variant"] = String(meta["variant"])
	var tint_v: Variant = meta.get("tint", null)
	if tint_v is Array:
		payload["tint"] = (tint_v as Array).duplicate()
	if meta.has("texture_path"):
		payload["texture_path"] = String(meta["texture_path"])
	if bool(meta.get("baby", false)):
		payload["baby"] = true
		payload["baby_until"] = _tick_now() + _BABY_TICKS
	Mc.world.edit(cell, Mc.blocks.state(_WATER), &"pack")
	var spawned := Mc.entities.spawn(mob_id, Vector3(cell) + Vector3(0.5, _RELEASE_LIFT, 0.5),
		payload)
	if spawned == null:
		return false
	player.inventory.set_slot(player.selected_slot, Mc.items.stack(_BUCKET, 1))
	return true

static func deposit_honey(pos: Vector3i) -> bool:
	if Mc.world == null:
		return false
	var st := Mc.world.get_block(pos)
	if st == null or st.is_air() or not is_hive_id(st.def_id):
		return false
	var lv := int(st.get_prop(&"honey_level"))
	if lv >= _HONEY_MAX:
		return false
	return Mc.world.edit(pos, st.with({&"honey_level": lv + 1}), &"pack")

static func try_harvest_hive(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack) -> bool:
	if state == null or state.is_air() or Mc.world == null:
		return false
	if not is_hive_id(state.def_id):
		return false
	if int(state.get_prop(&"honey_level")) < _HONEY_MAX:
		return false
	var held := StringName(String(tool.item_id)) if tool != null and not tool.is_empty() else &""
	if held == _SHEARS:
		Mc.world.edit(pos, state.with({&"honey_level": 0}), &"pack")
		_drop_comb(pos)
		_Wear.wear(player, tool)
		return true
	if held == _GLASS_BOTTLE and player != null:
		Mc.world.edit(pos, state.with({&"honey_level": 0}), &"pack")
		var slot := player.selected_slot
		if tool.count > 1:
			player.inventory.set_slot(slot, tool.with_count(tool.count - 1))
			player.inventory.add(Mc.items.stack(_HONEY_BOTTLE, 1))
		else:
			player.inventory.set_slot(slot, Mc.items.stack(_HONEY_BOTTLE, 1))
		return true
	return false

static func on_bamboo_random_tick(pos: Vector3i, state: McBlockState) -> void:
	if state == null or state.is_air() or Mc.world == null:
		return
	if state.def_id != _BAMBOO:
		return
	var above := pos + Vector3i(0, 1, 0)
	var up := Mc.world.get_block(above)
	if up == null or not up.is_air():
		return
	var height := 1
	var cursor := pos + Vector3i(0, -1, 0)
	for _i in _BAMBOO_MAX - 1:
		var st := Mc.world.get_block(cursor)
		if st == null or st.def_id != _BAMBOO:
			break
		height += 1
		cursor += Vector3i(0, -1, 0)
	if height >= _BAMBOO_MAX:
		return
	Mc.world.edit(above, Mc.blocks.state(_BAMBOO), &"pack")

static func lay_turtle_egg(turtle: McEntity, sand_pos: Vector3i) -> bool:
	if turtle == null or not is_instance_valid(turtle) or Mc.world == null:
		return false
	var ground := Mc.world.get_block(sand_pos)
	if ground == null or ground.def_id != _SAND:
		return false
	var above := sand_pos + Vector3i(0, 1, 0)
	var top := Mc.world.get_block(above)
	if top == null or not top.is_air() or not Mc.blocks.has(_TURTLE_EGG):
		return false
	var n := clampi(turtle.rng.randi_range(1, 4), 1, 4)
	var placed := Mc.world.edit(above,
		Mc.blocks.state(_TURTLE_EGG, {&"eggs": n, &"hatch": 0}), &"pack")
	if not placed:
		return false
	turtle.data.erase("has_egg")
	var belly := turtle.find_child("eggbelly", true, false)
	if belly is Node3D:
		(belly as Node3D).visible = false
	return true

static func on_turtle_egg_random_tick(pos: Vector3i, state: McBlockState) -> void:
	if state == null or state.is_air() or Mc.world == null or Mc.entities == null:
		return
	if state.def_id != _TURTLE_EGG:
		return
	var h := int(state.get_prop(&"hatch"))
	if h < 2:
		Mc.world.edit(pos, state.with({&"hatch": h + 1}), &"pack")
		return
	var n := clampi(int(state.get_prop(&"eggs")), 1, 4)
	Mc.world.edit(pos, _Air.new(), &"pack")
	var base := Vector3(pos) + Vector3(0.5, _EGG_BABY_LIFT, 0.5)
	for _i in n:
		Mc.entities.spawn(_TURTLE, base, {
			"baby": true, "baby_until": _tick_now() + _BABY_TICKS,
			"persistent": true, "amphibious": true,
		})

static func bind_creaking_to_heart(heart_pos: Vector3i, creaking: McEntity) -> void:
	if creaking == null or not is_instance_valid(creaking) or creaking.def == null:
		return
	creaking.data["heart_pos"] = heart_pos
	creaking.data["persistent"] = true
	if Mc.world == null:
		return
	var st := Mc.world.get_block(heart_pos)
	if st == null or st.is_air() or st.def_id != _CREAKING_HEART:
		return
	Mc.world.edit(heart_pos, st.with({&"active": "true"}), &"pack")

static func on_heart_broken(pos: Vector3i) -> void:
	if Mc.entities == null:
		return
	for e_v in Mc.entities.all():
		var e := e_v as McEntity
		if e == null or not is_instance_valid(e) or e.def == null or e.health <= 0.0:
			continue
		if e.def.id != _CREAKING:
			continue
		var hp_v: Variant = e.data.get("heart_pos", null)
		if not (hp_v is Vector3i) or Vector3i(hp_v) != pos:
			continue
		e.data.erase("heart_pos")
		e.data["no_loot"] = true
		e.damage(_HEART_BREAK_DAMAGE, {"kind": &"magic"})

static func try_leash(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if player == null or entity == null or entity.def == null:
		return false
	if entity.data.get("leashed_to") == player:
		var held_ok := stack == null or stack.is_empty() \
			or StringName(String(stack.item_id)) == _LEAD
		if not held_ok:
			return false
		entity.data.erase("leashed_to")
		player.inventory.add(Mc.items.stack(_LEAD, 1))
		return true
	if stack == null or stack.is_empty() or StringName(String(stack.item_id)) != _LEAD:
		return false
	if entity.data.has("leashed_to"):
		return false
	if not _LEASH_CATEGORIES.has(entity.def.category):
		return false
	if _UNLEASHABLE.has(entity.def.id):
		return false
	var slot := player.selected_slot
	if stack.count > 1:
		player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
	else:
		player.inventory.set_slot(slot, Mc.items.stack(&"", 0))
	entity.data["leashed_to"] = player
	entity.data["persistent"] = true
	return true

static func tick_leashed(entity: McEntity) -> void:
	if entity == null or not is_instance_valid(entity) or entity.def == null:
		return
	if not entity.data.has("leashed_to"):
		return
	var holder_v: Variant = entity.data.get("leashed_to")
	var holder := holder_v as Node3D
	if holder == null or not is_instance_valid(holder) or _holder_dead(holder) \
			or entity.global_position.distance_to(holder.global_position) > _LEASH_SNAP_DIST:
		entity.data.erase("leashed_to")
		_drop_lead(entity)
		return
	var d := entity.global_position.distance_to(holder.global_position)
	if d <= _LEASH_PULL_DIST or bool(entity.data.get("sitting", false)):
		return
	entity.nav_to(holder.global_position)
	entity.data["look_at"] = holder.global_position
	if d > _LEASH_TUG_DIST:
		var dir := (holder.global_position - entity.global_position).normalized()
		entity.launch(dir * _LEASH_TUG_FORCE)

static func _pack_meta(entity: McEntity) -> Dictionary:
	var meta := {}
	if entity.data.has("variant"):
		meta["variant"] = String(entity.data["variant"])
	var tint_v: Variant = entity.data.get("tint", null)
	if tint_v is Array:
		meta["tint"] = (tint_v as Array).duplicate()
	if entity.data.has("texture_path"):
		meta["texture_path"] = String(entity.data["texture_path"])
	meta["health"] = entity.health
	meta["baby"] = bool(entity.data.get("baby", false))
	return meta

static func _normal_cell(hit: McRayHit) -> Vector3i:
	return Vector3i(int(hit.normal.x), int(hit.normal.y), int(hit.normal.z))

static func _drop_comb(pos: Vector3i) -> void:
	var base := Vector3(pos) + Vector3(0.5, _HIVE_COMB_LIFT, 0.5)
	for off_v: Variant in [Vector3(-0.2, 0, 0), Vector3(0.2, 0, -0.15), Vector3(0, 0, 0.2)]:
		_drop_item_at(base + (off_v as Vector3), _HONEYCOMB, 1)

static func _drop_lead(entity: McEntity) -> void:
	_drop_item_at(entity.global_position + Vector3(0, 0.5, 0), _LEAD, 1)

static func _drop_item_at(pos: Vector3, id: StringName, count: int) -> void:
	if count <= 0 or not Mc.items.has(id) or Mc.entities == null:
		return
	Mc.entities.spawn(&"mc:item", pos, {"stack": {"item_id": id, "count": count, "data": {}}})

static func _holder_dead(holder: Node3D) -> bool:
	if holder is McPlayer:
		return (holder as McPlayer).health <= 0.0
	if holder is McEntity:
		return (holder as McEntity).health <= 0.0
	return true

static func _tick_now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0
