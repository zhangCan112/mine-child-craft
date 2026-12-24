extends McPack

const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _GenBiomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _GenCaves := preload("res://packs/vanilla/gen/caves_3d.gd")
const _GenOres := preload("res://packs/vanilla/gen/ores_full.gd")
const _GenTreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")
const _GenFlora := preload("res://packs/vanilla/gen/flora_surface.gd")
const _GenStructures := preload("res://packs/vanilla/gen/structures_overworld.gd")
const _GenNether := preload("res://packs/vanilla/gen/nether_terrain.gd")
const _GenEnd := preload("res://packs/vanilla/gen/end_terrain.gd")
const _TreeFell := preload("res://packs/vanilla/tree_fell.gd")
const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")
const _M3 := preload("res://packs/vanilla/m3_behaviors.gd")
const _M5 := preload("res://packs/vanilla/m5_survival.gd")
const _M6 := preload("res://packs/vanilla/m6_redstone.gd")
const _M7 := preload("res://packs/vanilla/m7_endgame.gd")
const _Variants := preload("res://packs/vanilla/mob_variants.gd")
const _Eco := preload("res://packs/vanilla/m8_ecology.gd")
const _Music := preload("res://packs/vanilla/music_director.gd")

var _rule_handle: int = -1
var _break_handle: int = -1
var _drops_handle: int = -1
var _xp_handle: int = -1
var _can_edit_handle: int = -1

var _exhaust_handle: int = -1
var _death_handle: int = -1
var _death_message_handle: int = -1

var _can_spawn_handle: int = -1

var _damage_handle: int = -1
var _eloot_handle: int = -1
var _group_handle: int = -1

var _m3_random_handle: int = -1
var _m3_neighbor_handle: int = -1
var _m3_use_block_handle: int = -1
var _m3_use_item_handle: int = -1
var _m3_activate_handle: int = -1

var _m5_use_entity_handle: int = -1
var _m5_use_block_handle: int = -1
var _m5_use_item_handle: int = -1
var _m5_random_handle: int = -1

var _m6_use_block_handle: int = -1
var _m6_use_item_handle: int = -1

var _m7_use_block_handle: int = -1

var _fall_nodes: Array = []

var _rng: RandomNumberGenerator = null

var _loot: Dictionary = {}

var _loot_sn: Dictionary = {}

var _entity_loot: Dictionary = {}

var _furnaces: Dictionary = {}

var _scheduled: Dictionary = {}

var _watched: Dictionary = {}

var _chunk_connected: bool = false

var _ticking: bool = false

var _anger_connected: bool = false

var _village_pending: Dictionary = {}

var _village_spawned: Dictionary = {}

var _trader_next: int = 0

var _day_phases: Dictionary = {}

var _danger_until: int = 0

var _music_mood: StringName = &""

const _DANGER_TICKS := 200

func _setup() -> void:
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	if not (res is JSON):
		push_error("vanilla: rules.json 加载失败或非 JSON 资源")
		return
	var rules: Dictionary = (res as JSON).data
	var rules_sn: Dictionary = {}
	for rk: Variant in rules.keys():
		rules_sn[StringName(String(rk))] = rules[rk]
	var miss := &"__vanilla_rule_miss__"
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		var val: Variant = rules_sn.get(name, miss)
		if not (val is StringName and val == miss):
			if name == &"worldgen_profile" and Mc.world != null:
				var layer := Mc.world.current_layer()
				if layer == &"nether" or layer == &"the_end":
					return String(layer)
			return val
		push_warning("vanilla: 未知 rule " + String(name))
		return default)
	Mc.hooks.set_meta(&"rule_fast_table", [_rule_handle, rules_sn])
	Mc.hooks.get_hook(&"rule")
	var loot_res: Variant = load("res://packs/vanilla/loot/blocks.json")
	if loot_res is JSON and (loot_res as JSON).data is Dictionary:
		_loot = (loot_res as JSON).data
		_loot_sn = {}
		for lk: Variant in _loot.keys():
			_loot_sn[StringName(String(lk))] = _loot[lk]
	else:
		push_error("vanilla: loot/blocks.json 加载失败，掉落回缺省 [自身物品]")
	_break_handle = Mc.hooks.set_hook(&"break_ticks", _on_break_ticks)
	_drops_handle = Mc.hooks.set_hook(&"block_drops", _on_block_drops)
	_xp_handle = Mc.hooks.set_hook(&"xp_reward", _on_xp_reward)
	_can_edit_handle = Mc.hooks.set_hook(&"can_edit", _on_can_edit)
	_exhaust_handle = Mc.hooks.set_hook(&"exhaustion", _on_exhaustion)
	_death_handle = Mc.hooks.set_hook(&"death_penalty", _on_death_penalty)
	_death_message_handle = Mc.hooks.set_hook(&"death_message", _on_death_message)
	_can_spawn_handle = Mc.hooks.set_hook(&"can_spawn", _on_can_spawn)
	Mc.hooks.set_meta(&"can_spawn_vanilla_handle", _can_spawn_handle)
	_damage_handle = Mc.hooks.set_hook(&"damage_amount", _on_damage_amount)
	_eloot_handle = Mc.hooks.set_hook(&"entity_drops", _on_entity_drops)
	_group_handle = Mc.hooks.set_hook(&"break_group", _TreeFell.group_for)
	_m3_random_handle = Mc.hooks.set_hook(&"random_tick", _M3.on_random_tick)
	_m3_neighbor_handle = Mc.hooks.set_hook(&"neighbor_update", _M3.on_neighbor_update)
	_m3_use_block_handle = Mc.hooks.set_hook(&"use_block", _M3.on_use_block)
	_m3_use_item_handle = Mc.hooks.set_hook(&"use_item", _M3.on_use_item)
	_m3_activate_handle = Mc.hooks.set_hook(&"redstone_activate",
		_M3.on_redstone_activate.bind(Mc.hooks.get_hook(&"redstone_activate")))
	var prev_use_entity := Mc.hooks.get_hook(&"use_entity")
	_m5_use_entity_handle = Mc.hooks.set_hook(&"use_entity",
		func(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
			if _on_use_entity_flint(player, entity, stack):
				return true
			if _M5.on_use_entity(player, entity, stack):
				return true
			if prev_use_entity.is_valid() \
					and bool(prev_use_entity.call(player, entity, stack)):
				return true
			return false)
	_m5_use_block_handle = Mc.hooks.set_hook(&"use_block",
		_M5.on_use_block.bind(Mc.hooks.get_hook(&"use_block")))
	_m5_use_item_handle = Mc.hooks.set_hook(&"use_item",
		_M5.on_use_item.bind(Mc.hooks.get_hook(&"use_item")))
	_m5_random_handle = Mc.hooks.set_hook(&"random_tick",
		_M5.on_random_tick.bind(Mc.hooks.get_hook(&"random_tick")))
	Mc.hooks.set_meta(&"random_tick_filter", [_m5_random_handle, {
		"ids": {&"minecraft:grass_block": true, &"minecraft:oak_sapling": true,
			&"minecraft:bamboo": true, &"minecraft:turtle_egg": true},
		"props": [&"age", &"moisture"],
	}])
	_m6_use_block_handle = Mc.hooks.set_hook(&"use_block",
		_M6.on_use_block.bind(Mc.hooks.get_hook(&"use_block")))
	_m6_use_item_handle = Mc.hooks.set_hook(&"use_item",
		_M6.on_use_item.bind(Mc.hooks.get_hook(&"use_item")))
	_m7_use_block_handle = Mc.hooks.set_hook(&"use_block",
		_M7.on_use_block.bind(Mc.hooks.get_hook(&"use_block")))
	Mc.events.on(&"block_group_broken", _on_group_broken)
	Mc.events.on(&"world_ended", _on_fall_world_ended)
	Mc.events.on(&"world_started", _on_music_world_started)
	Mc.events.on(&"world_ended", _on_music_world_ended)
	Mc.events.on(&"phase_changed", _on_music_phase_changed)
	Mc.events.on(&"layer_changed", _on_music_layer_changed)
	Mc.events.on(&"advancement_earned", _on_advancement_jingle)
	var phases_v: Variant = rules_sn.get(&"day_phases", {})
	_day_phases = phases_v if phases_v is Dictionary else {}
	for gen_sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		var plains_gen: McGenerator = gen_sc.new()
		plains_gen.set_meta(&"profile", "plains")
		Mc.world.register_generator(plains_gen)
	for m4_sc in [_GenBiomes, _GenCaves, _GenOres, _GenTreesBiomes, _GenFlora, _GenStructures]:
		var overworld_gen: McGenerator = m4_sc.new()
		overworld_gen.set_meta(&"profile", "overworld")
		Mc.world.register_generator(overworld_gen)
	var nether_gen: McGenerator = _GenNether.new()
	nether_gen.set_meta(&"profile", "nether")
	Mc.world.register_generator(nether_gen)
	var end_gen: McGenerator = _GenEnd.new()
	end_gen.set_meta(&"profile", "the_end")
	Mc.world.register_generator(end_gen)
	Mc.hud.register_skin(load("res://packs/vanilla/hud/java_desktop/skin.tres"))
	Mc.hud.register_skin(load("res://packs/vanilla/hud/bedrock_touch/skin.tres"))
	_setup_atlas()
	Mc.events.on(&"block_edited", _on_furnace_block_edited)
	Mc.events.on(&"world_started", _on_furnace_world_started)
	Mc.events.on(&"world_ended", _on_furnace_world_ended)
	Mc.events.on(&"entity_hurt", _on_entity_hurt)
	Mc.events.on(&"entity_spawned", _on_entity_spawned)
	Mc.events.on(&"entity_died", _on_entity_died)
	Mc.events.on(&"block_broken", _on_heart_block_broken)
	Mc.events.on(&"vanilla:village_house", _on_village_house_built)
	Mc.clock.tick.connect(_on_clock_mobs)
	_anger_connected = true
	Mc.world.chunk_ready.connect(_on_furnace_chunk_ready)
	_chunk_connected = true
	Mc.save.register_fragment(&"vanilla:furnaces", _furnaces_save, _furnaces_load)

func _teardown() -> void:
	if Mc.hooks != null:
		if Mc.hooks.has_meta(&"rule_fast_table"):
			Mc.hooks.remove_meta(&"rule_fast_table")
		if Mc.hooks.has_meta(&"random_tick_filter"):
			Mc.hooks.remove_meta(&"random_tick_filter")
		if Mc.hooks.has_meta(&"can_spawn_vanilla_handle"):
			Mc.hooks.remove_meta(&"can_spawn_vanilla_handle")
	_teardown_atlas()
	Mc.hud.set_skin(&"mc_bare")
	for h in [_rule_handle, _break_handle, _drops_handle, _xp_handle, _can_edit_handle,
			_exhaust_handle, _death_handle, _death_message_handle, _can_spawn_handle,
			_damage_handle, _eloot_handle,
			_group_handle, _m3_random_handle, _m3_neighbor_handle, _m3_use_block_handle,
			_m3_use_item_handle, _m5_use_entity_handle, _m5_use_block_handle,
			_m5_use_item_handle, _m5_random_handle, _m6_use_block_handle, _m6_use_item_handle,
		_m7_use_block_handle, _m3_activate_handle]:
		if h > 0:
			Mc.hooks.reset(h)
	_rule_handle = -1
	_break_handle = -1
	_drops_handle = -1
	_xp_handle = -1
	_can_edit_handle = -1
	_exhaust_handle = -1
	_death_handle = -1
	_death_message_handle = -1
	_can_spawn_handle = -1
	_damage_handle = -1
	_eloot_handle = -1
	_group_handle = -1
	_m3_random_handle = -1
	_m3_neighbor_handle = -1
	_m3_use_block_handle = -1
	_m3_use_item_handle = -1
	_m5_use_entity_handle = -1
	_m5_use_block_handle = -1
	_m5_use_item_handle = -1
	_m5_random_handle = -1
	_m6_use_block_handle = -1
	_m6_use_item_handle = -1
	_m7_use_block_handle = -1
	_m3_activate_handle = -1
	_clear_fall_nodes()
	_loot = {}
	_loot_sn = {}
	_entity_loot = {}
	_rng = null
	for pos_v: Variant in _scheduled.keys():
		Mc.clock.cancel(int(_scheduled[pos_v]))
	_scheduled.clear()
	_ticking = false
	for pos_v: Variant in _watched.keys():
		_furnace_disconnect(Vector3i(pos_v))
	_watched.clear()
	_village_pending.clear()
	_village_spawned.clear()
	_trader_next = 0
	_day_phases = {}
	_danger_until = 0
	_music_mood = &""
	if Mc.audio != null:
		Mc.audio.stop_music(1.0)
	if _chunk_connected and Mc.world != null:
		Mc.world.chunk_ready.disconnect(_on_furnace_chunk_ready)
		_chunk_connected = false
	if _anger_connected and Mc.clock != null:
		if Mc.clock.tick.is_connected(_on_clock_mobs):
			Mc.clock.tick.disconnect(_on_clock_mobs)
		_anger_connected = false
	Mc.events.off_all(self)

func _on_group_broken(origin: Vector3i, members: Array, _cause: StringName) -> void:
	if Mc.world == null or members.is_empty():
		return
	var n: Node3D = _TreeFallVisual.new()
	n.setup(origin, members)
	Mc.world.add_child(n)
	_fall_nodes = _fall_nodes.filter(func(v: Variant) -> bool: return is_instance_valid(v))
	_fall_nodes.append(n)

func _on_fall_world_ended() -> void:
	_clear_fall_nodes()

func _clear_fall_nodes() -> void:
	_fall_nodes = _fall_nodes.filter(func(v: Variant) -> bool: return is_instance_valid(v))
	for v: Variant in _fall_nodes:
		(v as Node3D).queue_free()
	_fall_nodes.clear()

func _on_music_world_started(_seed: int, _slot: int) -> void:
	_danger_until = 0
	_music_mood = &""
	_sync_music()

func _on_music_world_ended() -> void:
	_danger_until = 0
	_music_mood = &""
	if Mc.audio != null:
		Mc.audio.stop_music(1.0)

func _on_music_phase_changed(_phase: StringName, _time: int) -> void:
	_sync_music()

func _on_music_layer_changed(_from_layer: StringName, _to_layer: StringName) -> void:
	_sync_music()

func _on_advancement_jingle(_player, _id: StringName) -> void:
	if Mc.audio != null:
		Mc.audio.play(&"ui.advancement", Vector3.INF)

func _sync_music() -> void:
	if Mc.world == null or Mc.audio == null:
		return
	var tod := Mc.clock.time_of_day if Mc.clock != null else 0
	var danger := Mc.clock != null and Mc.clock.tick_count < _danger_until
	var mood: StringName = _Music.mood_for(Mc.world.current_layer(),
		_Music.is_night(tod, _day_phases), danger)
	if mood == _music_mood:
		return
	_music_mood = mood
	Mc.audio.set_music(mood)

const _ATLAS_PNG := "res://packs/vanilla/textures/atlas/block_atlas.png"
const _ATLAS_JSON := "res://packs/vanilla/textures/atlas/block_atlas.json"
const _TINTS_JSON := "res://packs/vanilla/textures/atlas/block_tints.json"
const _BIOME_JSON := "res://packs/vanilla/biome/biome_colors.json"
const _BIOME_ID := &"minecraft:plains"

const _ANIM_GROUPS: Dictionary = {
	&"water_still": [&"water_anim", &"water_frame"],
	&"lava_still": [&"lava_anim", &"lava_frame"],
	&"fire_0": [&"fire_anim", &"fire_frame"],
	&"nether_portal": [&"portal_anim", &"portal_frame"],
}

var _anims: Dictionary = {}
var _anim_connected: bool = false

func _setup_atlas() -> void:
	var mat: ShaderMaterial = Mc.world.block_material
	var tex_v: Variant = load(_ATLAS_PNG)
	var json_v: Variant = load(_ATLAS_JSON)
	if not (tex_v is Texture2D) or not (json_v is JSON) or not ((json_v as JSON).data is Dictionary):
		push_error("vanilla: 方块图集缺失（先跑 node godot/tools/bake-block-atlas.mjs + godot --import），区块回占位图集")
		return
	var data: Dictionary = (json_v as JSON).data
	var meta_v: Variant = data.get(&"_meta", {})
	var grid := int((meta_v as Dictionary).get("grid", 16)) if meta_v is Dictionary else 16
	mat.set_shader_parameter(&"atlas", tex_v)
	mat.set_meta(&"atlas_map", data)
	mat.set_meta(&"atlas_grid", grid)
	_setup_anims(mat, meta_v if meta_v is Dictionary else {}, grid)
	_setup_tints(mat)

func _teardown_atlas() -> void:
	if Mc.world == null:
		return
	var mat: ShaderMaterial = Mc.world.block_material
	mat.set_shader_parameter(&"atlas", null)
	if _anim_connected and Mc.clock != null:
		if Mc.clock.tick.is_connected(_on_clock_anim):
			Mc.clock.tick.disconnect(_on_clock_anim)
	_anim_connected = false
	for a: Dictionary in _anims.values():
		mat.set_shader_parameter(a["anim"], Vector4.ZERO)
		mat.set_shader_parameter(a["frame"], 0.0)
	_anims.clear()
	mat.set_shader_parameter(&"tint_count", 0)
	for k in [&"atlas_map", &"atlas_grid", &"tint_face", &"tint_colors"]:
		if mat.has_meta(k):
			mat.remove_meta(k)

func _setup_anims(mat: ShaderMaterial, meta: Dictionary, grid: int) -> void:
	var anim_v: Variant = meta.get(&"anim", null)
	if not (anim_v is Dictionary) or (anim_v as Dictionary).is_empty():
		return
	var cs := 1.0 / float(maxi(grid, 1))
	for name_v: Variant in (anim_v as Dictionary).keys():
		var group: Variant = _ANIM_GROUPS.get(StringName(String(name_v)), null)
		if not (group is Array) or (group as Array).size() != 2:
			continue
		var a: Variant = (anim_v as Dictionary)[name_v]
		if not (a is Dictionary):
			continue
		var ad: Dictionary = a
		var cell0 := int(ad.get(&"cell0", 0))
		var frames := int(ad.get(&"frames", 0))
		var frametime := maxi(int(ad.get(&"frametime", 1)), 1)
		var anim_p: StringName = (group as Array)[0]
		var frame_p: StringName = (group as Array)[1]
		mat.set_shader_parameter(anim_p, Vector4(float(cell0 % grid) * cs, float(cell0 / grid) * cs, cs,
			float(int(ad.get(&"cols", 1)))))
		mat.set_shader_parameter(frame_p, 0.0)
		_anims[String(name_v)] = {"anim": anim_p, "frame": frame_p, "frames": frames,
			"frametime": frametime, "cur": 0}
	if _anims.is_empty():
		return
	for a2: Dictionary in _anims.values():
		if int(a2["frames"]) > 0:
			if Mc.clock != null:
				Mc.clock.tick.connect(_on_clock_anim)
				_anim_connected = true
			break

func _on_clock_anim(n: int) -> void:
	if _anims.is_empty() or Mc.world == null:
		return
	var mat: ShaderMaterial = Mc.world.block_material
	for a: Dictionary in _anims.values():
		var frames := int(a["frames"])
		if frames <= 0 or n % int(a["frametime"]) != 0:
			continue
		a["cur"] = (int(a["cur"]) + 1) % frames
		mat.set_shader_parameter(a["frame"], float(int(a["cur"])))

func _setup_tints(mat: ShaderMaterial) -> void:
	var tints_v: Variant = load(_TINTS_JSON)
	if tints_v is JSON and (tints_v as JSON).data is Dictionary:
		var src: Dictionary = (tints_v as JSON).data
		var face: Dictionary = {}
		for k: Variant in src.keys():
			var v: Variant = src[k]
			if String(k).begins_with("_") or not (v is Array) or (v as Array).size() != 6:
				continue
			var arr: PackedInt32Array = PackedInt32Array()
			for n: Variant in v:
				arr.append(int(n))
			face[StringName(String(k))] = arr
		mat.set_meta(&"tint_face", face)
	else:
		push_warning("vanilla: block_tints.json 缺失（先跑 node godot/tools/bake-block-atlas.mjs），群系着色关闭")
	var biome_v: Variant = load(_BIOME_JSON)
	if biome_v is JSON and (biome_v as JSON).data is Dictionary:
		var bdata: Dictionary = (biome_v as JSON).data
		var biomes: Variant = bdata.get(&"biomes", {})
		var b: Variant = (biomes as Dictionary).get(_BIOME_ID, null) if biomes is Dictionary else null
		if b is Dictionary:
			var bd: Dictionary = b
			var colors := PackedColorArray([Color.BLACK,
				Color.html(String(bd.get(&"grass_color", "#FFFFFF"))),
				Color.html(String(bd.get(&"foliage_color", "#FFFFFF"))),
				Color.html(String(bd.get(&"water_color", bdata.get(&"default_water_color", "#FFFFFF"))))])
			var count := colors.size()
			while colors.size() < 8:
				colors.append(Color.BLACK)
			mat.set_shader_parameter(&"tint_colors", colors)
			mat.set_shader_parameter(&"tint_count", count)
		else:
			push_warning("vanilla: biome_colors.json 缺群系 " + String(_BIOME_ID) + "，群系着色关闭")
	else:
		push_warning("vanilla: biome_colors.json 缺失（先跑 node godot/tools/bake-biome-colors.mjs），群系着色关闭")

func _on_break_ticks(state: McBlockState, tool: McStack, ctx: Dictionary) -> int:
	var def := state.def() if state != null else null
	if def == null:
		return 1
	var h := def.hardness
	if h < 0:
		return -1
	if h == 0:
		return 0
	var speed := 1.0
	var best := false
	var tier := 0
	var ttype := ""
	if tool != null and not tool.is_empty() and Mc.items.has(tool.item_id):
		var t: Dictionary = (Mc.items.get_def(tool.item_id) as McItemDef).tool
		if not t.is_empty() and t.has("type"):
			ttype = String(t["type"])
			tier = int(t.get("tier", 0))
			best = def.tags.has(StringName("minecraft:mineable/" + ttype))
			if best:
				speed = float(t.get("speed", 1))
	var req_type := ""
	var req_tier := -1
	var entry_v: Variant = _loot.get(String(def.id))
	if entry_v is Dictionary and (entry_v as Dictionary).has("requires_tool"):
		var req: Dictionary = (entry_v as Dictionary)["requires_tool"]
		req_type = String(req.get("type", ""))
		req_tier = int(req.get("tier", 0))
	var tag_need := _tier_need(def)
	var can_harvest := true
	if req_tier >= 0:
		can_harvest = ttype == req_type and tier >= req_tier
	if tag_need > 0:
		can_harvest = can_harvest and tier >= tag_need
	if best and not can_harvest:
		speed = 1.0
	if best and can_harvest and tool != null:
		var eff := _ench_level(tool, &"efficiency")
		if eff > 0:
			speed += float(eff * eff + int(_rule(&"enchant_efficiency_base", 1)))
	var haste_lv := float(ctx.get("haste", 0))
	var fatigue_lv := float(ctx.get("mining_fatigue", 0))
	if haste_lv > 0.0:
		speed *= 1.0 + 0.2 * haste_lv
	if bool(ctx.get("is_underwater", false)):
		speed /= 5.0
	if not bool(ctx.get("is_on_ground", true)):
		speed /= 5.0
	if fatigue_lv > 0.0:
		speed *= pow(0.3, minf(fatigue_lv, 4.0))
	elif haste_lv == 0.0 and ctx.has("mining_mult"):
		speed *= maxf(float(ctx.get("mining_mult", 1.0)), 0.001)
	if speed >= 30.0 * h:
		return 0
	var denom := 30.0 if can_harvest else 100.0
	return int(ceil(1.0 / (speed / h / denom)))

func _on_block_drops(state: McBlockState, tool: McStack, cause: StringName) -> Array:
	var def := state.def() if state != null else null
	if def == null or state.is_air():
		return []
	var entry_v: Variant = _loot_sn.get(state.def_id)
	if not (entry_v is Dictionary):
		return _self_drop(def.id) if cause == &"explosion" or _tier_ok(def, tool) else []
	var entry: Dictionary = entry_v
	if cause != &"explosion" and not _tool_ok(def, entry, tool):
		return []
	var silk := _ench_level(tool, &"silk_touch") if cause != &"explosion" else 0
	if silk > 0 and not def.properties.has(&"age") and Mc.items.has(def.id):
		return [Mc.items.stack(def.id, 1)]
	var fortune := _ench_level(tool, &"fortune") if cause != &"explosion" else 0
	var age_v: Variant = state.get_prop(&"age")
	var chance := 1.0
	if cause == &"explosion" and Mc.hooks != null:
		var rule_cb := Mc.hooks.get_hook(&"rule")
		chance = float(rule_cb.call(&"explosion_drop_chance", 1.0)) if rule_cb.is_valid() else 1.0
	var out: Array = []
	var stopped := false
	for pool_v in entry.get("drops", []):
		if stopped:
			break
		if not (pool_v is Dictionary):
			continue
		var pool: Dictionary = pool_v
		if age_v is int and not _age_ok(pool, int(age_v)):
			continue
		var p := chance if cause == &"explosion" else float(pool.get("chance", 1.0))
		if p < 1.0 and _loot_rng().randf() >= p:
			continue
		var n := int(pool.get("min", 1))
		var mx := int(pool.get("max", n))
		if bool(pool.get("fortune", false)) and fortune > 0:
			mx += fortune
		if mx > n:
			n = _loot_rng().randi_range(n, mx)
		var s := Mc.items.stack(StringName(String(pool.get("item", ""))), maxi(n, 1))
		if s.is_empty():
			continue
		out.append(s)
		if bool(pool.get("exclusive", false)):
			stopped = true
	return out

static func _age_ok(pool: Dictionary, age: int) -> bool:
	if pool.has("age_min") and age < int(pool["age_min"]):
		return false
	if pool.has("age_max") and age > int(pool["age_max"]):
		return false
	return true

static func _ench_level(stack: McStack, ench: StringName) -> int:
	if stack == null or stack.is_empty():
		return 0
	var v: Variant = stack.data.get("enchants", null)
	if not (v is Dictionary):
		return 0
	return int((v as Dictionary).get(ench, 0))

func _rule(name: StringName, default: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, default) if cb.is_valid() else default

func _tier_need(def: McBlockDef) -> int:
	if def.tags.has(&"minecraft:needs_diamond_tool"):
		return 3
	if def.tags.has(&"minecraft:needs_iron_tool"):
		return 2
	if def.tags.has(&"minecraft:needs_stone_tool"):
		return 1
	return 0

func _tier_ok(def: McBlockDef, tool: McStack) -> bool:
	var need := _tier_need(def)
	if need == 0:
		return true
	if tool == null or tool.is_empty() or not Mc.items.has(tool.item_id):
		return false
	var t: Dictionary = (Mc.items.get_def(tool.item_id) as McItemDef).tool
	var ttype := String(t.get("type", ""))
	return int(t.get("tier", 0)) >= need and def.tags.has(StringName("minecraft:mineable/" + ttype))

func _tool_ok(def: McBlockDef, entry: Dictionary, tool: McStack) -> bool:
	var req_v: Variant = entry.get("requires_tool")
	if not (req_v is Dictionary):
		return true
	var req: Dictionary = req_v
	if tool == null or tool.is_empty() or not Mc.items.has(tool.item_id):
		return false
	var t: Dictionary = (Mc.items.get_def(tool.item_id) as McItemDef).tool
	if t.is_empty():
		return false
	var ttype := String(t.get("type", ""))
	var want := String(req.get("type", ""))
	var tier := int(t.get("tier", 0))
	var need := int(req.get("tier", 0))
	return ttype == want and tier >= need \
		and def.tags.has(StringName("minecraft:mineable/" + want))

func _on_xp_reward(source: Dictionary, ctx: Dictionary) -> int:
	var ent_v: Variant = source.get("entity")
	if ent_v is McEntity:
		var e := ent_v as McEntity
		var killer: Variant = ctx.get("attacker")
		if not (is_instance_valid(killer) and killer is McPlayer) or e.def == null:
			return 0
		var rule_cb := Mc.hooks.get_hook(&"rule")
		var table: Dictionary = rule_cb.call(&"mob_xp", {}) if rule_cb.is_valid() else {}
		var key := String(e.def.id)
		if not table.has(key):
			table = rule_cb.call(&"passive_xp", {}) if rule_cb.is_valid() else {}
		var v: Variant = table.get(key, 0)
		return int(v)
	var state_v: Variant = source.get("state")
	if not (state_v is McBlockState):
		return 0
	var state: McBlockState = state_v
	var entry_v: Variant = _loot_sn.get(state.def_id)
	if not (entry_v is Dictionary):
		return 0
	var xp_v: Variant = (entry_v as Dictionary).get("xp")
	if not (xp_v is Array) or (xp_v as Array).size() < 2:
		return 0
	var arr: Array = xp_v
	return _loot_rng().randi_range(int(arr[0]), int(arr[1]))

func _on_damage_amount(target, amount: float, source: Dictionary) -> float:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var scale: float = rule_cb.call(&"difficulty_scale", 1.0) if rule_cb.is_valid() else 1.0
	var atk: Variant = source.get("attacker") if source is Dictionary else null
	if target is McPlayer and is_instance_valid(atk) and atk is McEntity \
			and (atk as McEntity).def != null \
			and (atk as McEntity).def.category != &"passive" \
			and Mc.clock != null and _DANGER_TICKS > 0:
		_danger_until = Mc.clock.tick_count + _DANGER_TICKS
		_sync_music()
	if source is Dictionary and bool(source.get("projectile", false)) \
			and is_instance_valid(target) and target is McEntity \
			and (target as McEntity).def != null \
			and (target as McEntity).def.id == _ENDERMAN_ID:
		_tp_dodge(target as McEntity)
		return 0.0
	if is_instance_valid(target) and target is McEntity \
			and (target as McEntity).def != null \
			and (target as McEntity).def.id == _CREAKING_ID \
			and (target as McEntity).data.has("heart_pos"):
		var hit_v: Variant = source.get("attacker") if source is Dictionary else null
		if is_instance_valid(hit_v) and hit_v is Node3D:
			(target as McEntity).data["last_hit_from"] = (hit_v as Node3D).global_position
		return 0.0
	if is_instance_valid(atk) and atk is McEntity and target != null \
			and is_instance_valid(target) and (atk as McEntity).def != null:
		var aid: StringName = (atk as McEntity).def.id
		if bool((atk as McEntity).data.get("burning", false)) \
				and _ZOMBIE_CALL.has(aid) and target is McEntity:
			(target as McEntity).data["burning"] = true
		if target.has_method("add_effect"):
			if aid == &"minecraft:husk":
				target.call("add_effect", &"minecraft:hunger", 140, 0)
			elif aid == &"minecraft:bee":
				target.call("add_effect", &"minecraft:poison", 200, 0)
		if aid == &"minecraft:bee" and target is Node3D:
			var bee_e := atk as McEntity
			if not bool(bee_e.data.get("stung", false)):
				var now_t := int(Mc.clock.tick_count) if Mc.clock != null else 0
				bee_e.data["stung"] = true
				bee_e.data["sting_death_at"] = now_t + bee_e.rng.randi_range(1000, 1200)
				bee_e.data.erase("target")
				bee_e.data.erase("hurt_by")
				bee_e.data.erase("hurt_until")
				bee_e.data.erase("panic_until")
			for b_v in Mc.entities.overlap(bee_e.global_position, 16.0):
				var b := b_v as McEntity
				if b != null and b != bee_e and is_instance_valid(b) \
						and b.def != null and b.def.id == &"minecraft:bee":
					b.data["hurt_by"] = target
		if aid == _IRON_GOLEM_ID and target is McEntity \
				and (target as McEntity).def != null \
				and (target as McEntity).def.category == &"hostile":
			(target as McEntity).knockback(Vector3(0, _GOLEM_KNOCK_UP, 0))
	if _is_lightning(source) and is_instance_valid(target) and target is McEntity \
			and (target as McEntity).def != null:
		var tid: StringName = (target as McEntity).def.id
		var shield := tid == _CREEPER_ID \
			and not bool((target as McEntity).data.get("charged", false))
		if shield or tid == _MOOSHROOM_ID:
			var cap: float = maxf((target as McEntity).health - 1.0, 0.0)
			var capped := minf(amount, cap)
			if capped <= 0.0:
				if shield:
					_Variants.set_creeper_charged(target as McEntity, true)
				else:
					_Variants.toggle_mooshroom_brown(target as McEntity)
			return capped
	if target is McEntity and (target as McEntity).def != null \
			and (target as McEntity).def.id == &"minecraft:armadillo" \
			and bool((target as McEntity).data.get("shell", false)):
		var mult: float = rule_cb.call(&"shell_damage_mult", 1.0) if rule_cb.is_valid() else 1.0
		return amount * scale * mult
	var out := amount * scale
	if is_instance_valid(target) and target is McEntity \
			and (target as McEntity).def != null \
			and (target as McEntity).def.id == _WITCH_ID \
			and source is Dictionary \
			and StringName(String(source.get("kind", ""))) == &"magic":
		out *= 0.15
	return out

func _on_entity_drops(e: McEntity, ctx: Dictionary) -> Array:
	if e == null or e.def == null:
		return []
	if bool(e.data.get("no_loot", false)):
		return []
	if e.def.id == &"minecraft:slime" or e.def.id == &"minecraft:slime_medium":
		return []
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var kinds_v: Variant = rule_cb.call(&"redstone_minecarts", {}) if rule_cb.is_valid() else {}
	if e.def.physics_kind == &"rail" and kinds_v is Dictionary \
			and (kinds_v as Dictionary).has(String(e.def.id)):
		return _cart_drops(e)
	var entries := _entity_loot_table(String(e.def.id))
	var sheared := e.def.id == &"minecraft:sheep" \
		and bool(e.data.get("sheared", false))
	var last: Variant = ctx.get("last_attacker")
	var by_player: bool = is_instance_valid(last) and last is McPlayer
	var looting := int(ctx.get("looting_level", 0))
	var out: Array = []
	for entry_v in entries:
		if not (entry_v is Dictionary):
			continue
		var entry: Dictionary = entry_v
		if bool(entry.get("requires_player_kill", false)) and not by_player:
			continue
		var id := StringName(String(entry.get("item", "")))
		if sheared and String(id).ends_with("wool"):
			continue
		var chance := float(entry.get("chance", 1.0))
		if chance < 1.0 and _loot_rng().randf() >= chance:
			continue
		var lo: int = maxi(int(entry.get("min", 1)), 0)
		var hi := maxi(int(entry.get("max", lo)), lo)
		var n := _loot_rng().randi_range(lo, hi) + looting * int(entry.get("looting_bonus", 0))
		if n <= 0:
			continue
		if bool(ctx.get("burning", false)) and entry.has("cooked_item"):
			id = StringName(String(entry.get("cooked_item", "")))
		if not Mc.items.has(id):
			continue
		out.append(Mc.items.stack(id, n))
	return out

func _cart_drops(e: McEntity) -> Array:
	var out: Array = []
	if Mc.items.has(e.def.id):
		out.append(Mc.items.stack(e.def.id, 1))
	var inv_v: Variant = e.data.get("container", null)
	if is_instance_valid(inv_v) and inv_v is McInventory:
		var inv := inv_v as McInventory
		for i in range(inv.size):
			var s := inv.get_slot(i)
			if not s.is_empty():
				out.append(s)
	return out

func _entity_loot_table(id: String) -> Array:
	if _entity_loot.has(id):
		return _entity_loot[id]
	var p := "res://packs/vanilla/loot/entities/%s.json" % id.trim_prefix("minecraft:")
	var arr: Array = []
	if ResourceLoader.exists(p):
		var res: Variant = load(p)
		if res is JSON and (res as JSON).data is Array:
			arr = (res as JSON).data
	_entity_loot[id] = arr
	return arr

func _on_can_edit(kind: StringName, pos: Vector3i, state: McBlockState, _player) -> bool:
	if kind != &"player_place" or state == null or state.is_air():
		return true
	var soils_v: Variant = _rule(&"crop_soils", {})
	if not (soils_v is Dictionary):
		return true
	var soils: Variant = (soils_v as Dictionary).get(String(state.def_id), null)
	if not (soils is Array):
		return true
	if Mc.world == null:
		return false
	var below := Mc.world.get_block(pos + Vector3i(0, -1, 0))
	for s_v: Variant in (soils as Array):
		if below.def_id == StringName(String(s_v)):
			return true
	return false

const _FLEX_GROUND_SPAWNERS: Array[StringName] = [&"minecraft:rabbit", &"minecraft:polar_bear",
	&"minecraft:wolf", &"minecraft:fox", &"minecraft:goat", &"minecraft:armadillo"]
const _FLEX_GROUNDS: Array[StringName] = [&"minecraft:sand", &"minecraft:snow_block",
	&"minecraft:podzol", &"minecraft:dirt", &"minecraft:coarse_dirt", &"minecraft:mycelium",
	&"minecraft:stone"]

func _on_can_spawn(def: McEntityDef, _pos: Vector3, ctx: Dictionary) -> bool:
	if def == null:
		return false
	var rules := Mc.hooks.get_hook(&"rule")
	var has_r := rules.is_valid()
	var cap_table: Dictionary = rules.call(&"mob_cap", {}) if has_r else {}
	var cap: int = int(float(cap_table.get(String(def.category), 0)) \
		* float(int(ctx.get("chunk_count", 0))) / 289.0)
	if not bool(ctx.get("from_generation", false)) \
			and int(ctx.get("category_count", 0)) >= cap:
		return false
	if def.category == &"aquatic":
		return bool(ctx.get("in_water", false))
	if def.category == &"ambient":
		return not bool(ctx.get("is_surface", false)) \
			and int(ctx.get("sky_light", 0)) == 0 \
			and int(ctx.get("block_light", 0)) <= 3
	if def.category != &"hostile":
		var ground := StringName(String(ctx.get("ground", &"")))
		if ground == &"minecraft:grass_block":
			return true
		if has_r and not bool(rules.call(&"spawn_passive_grass_only", false)):
			return true
		return _FLEX_GROUND_SPAWNERS.has(def.id) \
			and _FLEX_GROUNDS.has(ground)
	if not bool(ctx.get("is_surface", false)):
		return int(ctx.get("sky_light", 0)) == 0 \
			and int(ctx.get("block_light", 0)) == 0
	if int(ctx.get("block_light", 0)) != 0:
		return false
	var sky := int(ctx.get("sky_light", 0))
	var max_sky: int = int(rules.call(&"spawn_max_sky_light", 0)) if has_r else 0
	if sky > max_sky:
		return false
	var roll_max: int = int(rules.call(&"spawn_sky_roll_max", 0)) if has_r else 0
	if sky > _loot_rng().randi_range(0, roll_max):
		return false
	return true

func _on_exhaustion(amount: float, action: StringName, _player) -> float:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var table: Dictionary = rule_cb.call(&"exhaustion", {}) if rule_cb.is_valid() else {}
	return float(table.get(String(action), 0.0)) * amount

func _on_death_penalty(_player) -> Dictionary:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var keep: bool = bool(rule_cb.call(&"keep_inventory", false)) if rule_cb.is_valid() else false
	return {"drop_inventory": not keep, "xp": 1.0}

func _on_death_message(_player, cause: Dictionary) -> String:
	if cause.is_empty():
		return ""
	var kind := StringName(String(cause.get("kind", &"")))
	var attacker := StringName(String(cause.get("attacker_id", &"")))
	var projectile := bool(cause.get("projectile", false))
	match kind:
		&"fall":
			return _death_text(&"death.message.fall", "你从高处摔了下来")
		&"drowning", &"drown":
			return _death_text(&"death.message.drown", "你淹死了")
		&"starvation", &"starve":
			return _death_text(&"death.message.starve", "你饿死了")
		&"lava":
			return _death_text(&"death.message.lava", "你掉进岩浆里烧死了")
		&"on_fire", &"fire":
			return _death_text(&"death.message.fire", "你被烧死了")
		&"in_wall", &"suffocation":
			return _death_text(&"death.message.in_wall", "你被方块卡住憋死了")
		&"void":
			return _death_text(&"death.message.void", "你掉进了虚空")
		&"cactus":
			return _death_text(&"death.message.cactus", "你被仙人掌扎死了")
		&"freeze":
			return _death_text(&"death.message.freeze", "你被冻死了")
		&"lightning":
			return _death_text(&"death.message.lightning", "你被闪电劈死了")
		&"explosion":
			return _death_explosion_text(attacker)
		&"attack", &"mob_attack":
			return _death_attack_text(attacker, projectile)
		&"magic":
			return _death_text(&"death.message.magic", "你被魔法杀死了")
	return _death_text(&"death.message.unknown", "你倒下了")

func _death_explosion_text(attacker: StringName) -> String:
	if attacker == &"minecraft:tnt" or attacker == &"minecraft:tnt_minecart":
		return _death_text(&"death.message.tnt", "你被TNT炸死了")
	var who := _death_entity_name(attacker)
	if who == "":
		return _death_text(&"death.message.explosion", "你被炸死了")
	return _death_format(&"death.message.explosion.mob", "你被%s炸死了", who)

func _death_attack_text(attacker: StringName, projectile: bool) -> String:
	var who := _death_entity_name(attacker)
	if who == "":
		if projectile:
			return _death_text(&"death.message.shot", "你被射死了")
		return _death_text(&"death.message.killed", "你被杀死了")
	if projectile:
		if attacker == &"minecraft:llama":
			return _death_format(&"death.message.spit", "你被%s的唾沫喷死了", who)
		if attacker == &"minecraft:witch":
			return _death_format(&"death.message.potion", "你被%s的魔法药水砸死了", who)
		return _death_format(&"death.message.projectile", "你被%s射死了", who)
	if attacker == &"minecraft:bee":
		return _death_format(&"death.message.bee", "你被%s蜇死了", who)
	if attacker == &"minecraft:pufferfish":
		return _death_format(&"death.message.pufferfish", "你被%s刺死了", who)
	if attacker == &"minecraft:goat":
		return _death_format(&"death.message.goat", "你被%s撞死了", who)
	return _death_format(&"death.message.mob", "你被%s杀死了", who)

func _death_text(key: StringName, fallback: String) -> String:
	var text: String = TranslationServer.translate(String(key))
	return text if text != "" and text != String(key) else fallback

func _death_format(key: StringName, fallback: String, who: String) -> String:
	return _death_text(key, fallback) % who

func _death_entity_name(id: StringName) -> String:
	if id == &"":
		return ""
	var key := "entity." + String(id).replace(":", ".")
	var text: String = TranslationServer.translate(key)
	return "" if text == "" or text == key else text

func _self_drop(id: StringName) -> Array:
	if not Mc.items.has(id):
		return []
	var s := Mc.items.stack(id, 1)
	return [s]

func _loot_rng() -> RandomNumberGenerator:
	if _rng == null:
		_rng = RandomNumberGenerator.new()
		_rng.seed = Mc.world.seed if Mc.world != null else 0
	return _rng

func _is_furnace(st: McBlockState) -> bool:
	if st == null or st.is_air():
		return false
	var d := st.def()
	return d != null and d.screen == &"furnace"

func _on_furnace_block_edited(pos: Vector3i, old: McBlockState, new: McBlockState,
		_cause: StringName) -> void:
	var new_is := _is_furnace(new)
	var old_is := _is_furnace(old)
	if new_is and not old_is:
		_furnace_watch(pos)
		_furnace_wake(pos)
	elif new_is and old_is:
		_furnace_wake(pos)
	elif old_is and not new_is:
		_furnace_unwatch(pos)

func _furnace_watch(pos: Vector3i) -> void:
	if _watched.has(pos):
		return
	var inv := Mc.world.get_container(pos)
	if inv == null:
		return
	var cb := _on_furnace_container_changed.bind(pos)
	if not inv.changed.is_connected(cb):
		inv.changed.connect(cb)
	_watched[pos] = {"inv": inv, "cb": cb}

func _furnace_disconnect(pos: Vector3i) -> void:
	var w: Dictionary = _watched.get(pos, {})
	var inv: McInventory = w.get("inv")
	var cb: Callable = w.get("cb", Callable())
	if inv != null and is_instance_valid(inv) and cb.is_valid() and inv.changed.is_connected(cb):
		inv.changed.disconnect(cb)

func _furnace_unwatch(pos: Vector3i) -> void:
	if _watched.has(pos):
		_furnace_disconnect(pos)
		_watched.erase(pos)
	if _scheduled.has(pos):
		Mc.clock.cancel(int(_scheduled[pos]))
		_scheduled.erase(pos)
	var f: Dictionary = _furnaces.get(pos, {})
	var xp := float(f.get("xp", 0.0))
	if xp >= 1.0:
		Mc.entities.spawn(&"mc:xp_orb", Vector3(pos) + Vector3(0.5, 0.5, 0.5),
			{"value": int(floor(xp))})
	_furnaces.erase(pos)

func _on_furnace_container_changed(pos: Vector3i) -> void:
	_furnace_wake(pos)

func _on_furnace_chunk_ready(cx: int, cz: int) -> void:
	for pos_v: Variant in _furnaces.keys():
		var pos := Vector3i(pos_v)
		if Mc.world.chunk_of(pos) == Vector2i(cx, cz):
			_furnace_wake(pos)
	_village_flush(cx, cz)

func _on_furnace_world_started(_seed: int, _slot: int) -> void:
	_rng = null
	for pos_v: Variant in _furnaces.keys():
		_furnace_wake(Vector3i(pos_v))

func _on_furnace_world_ended() -> void:
	for pos_v: Variant in _scheduled.keys():
		Mc.clock.cancel(int(_scheduled[pos_v]))
	_scheduled.clear()
	_ticking = false
	for pos_v: Variant in _watched.keys():
		_furnace_disconnect(Vector3i(pos_v))
	_watched.clear()
	_furnaces.clear()
	_village_pending.clear()
	_village_spawned.clear()
	_trader_next = 0

func _on_entity_hurt(entity: McEntity, _amount: float, source: Variant) -> void:
	if entity == null or entity.def == null:
		return
	if _is_lightning(source) and _convert_on_lightning(entity):
		return
	var attacker: Variant = source.get("attacker") if source is Dictionary else null
	var atk: Node3D = attacker as Node3D if (is_instance_valid(attacker) and attacker is Node3D) else null
	var tick := int(Mc.clock.tick_count) if Mc.clock != null else 0
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var revenge: int = int(rule_cb.call(&"revenge_duration_ticks", 400)) \
		if rule_cb.is_valid() else 400
	var panic: int = int(rule_cb.call(&"panic_duration_ticks", 100)) \
		if rule_cb.is_valid() else 100
	entity.data["hurt_until"] = tick + revenge
	entity.data["panic_until"] = tick + panic
	var owner_hit := false
	if bool(entity.data.get("tamed", false)):
		var owner_v: Variant = entity.data.get("owner")
		if owner_v is int:
			owner_hit = atk != null and atk.get_instance_id() == int(owner_v)
		elif (owner_v is String or owner_v is StringName) and String(owner_v) == "__player__":
			owner_hit = atk is McPlayer
		elif owner_v == null:
			owner_hit = atk is McPlayer
		else:
			owner_hit = atk == owner_v
	if atk != null and atk != entity and not owner_hit:
		entity.data["hurt_by"] = atk
	if entity.def.id == &"minecraft:enderman":
		entity.data["angry"] = true
		entity.data["tp_cd"] = 0
	if entity.def.id == &"minecraft:wolf" and not owner_hit \
			and (atk is McPlayer or atk is McEntity):
		var radius: float = rule_cb.call(&"wolf_pack_radius", 0.0) if rule_cb.is_valid() else 0.0
		if radius > 0.0:
			for other_v in Mc.entities.overlap(entity.global_position, radius):
				var other := other_v as McEntity
				if other != null and other != entity and other.def != null \
						and other.def.id == &"minecraft:wolf":
					other.data["hurt_by"] = atk
	if entity.def.id == &"minecraft:polar_bear" \
			and bool(entity.data.get("baby", false)) \
			and (atk is McPlayer or atk is McEntity):
		var cub_r: float = rule_cb.call(&"polar_bear_cub_radius", 0.0) if rule_cb.is_valid() else 0.0
		if cub_r > 0.0:
			for bear_v in Mc.entities.overlap(entity.global_position, cub_r):
				var bear := bear_v as McEntity
				if bear != null and bear != entity and bear.def != null \
						and bear.def.id == &"minecraft:polar_bear" \
						and not bool(bear.data.get("baby", false)):
					bear.data["hurt_by"] = atk
	if _ZOMBIE_CALL.has(entity.def.id) and atk != null and atk != entity:
		for ally_v in Mc.entities.overlap(entity.global_position, 16.0):
			var ally := ally_v as McEntity
			if ally == null or ally == entity or not is_instance_valid(ally):
				continue
			if ally.def == null or ally.def.id != entity.def.id:
				continue
			if ally.target() != null:
				continue
			ally.data["target"] = atk
	if atk is McPlayer and not owner_hit:
		var prot: float = rule_cb.call(&"wolf_pack_radius", 16.0) if rule_cb.is_valid() else 16.0
		if prot > 0.0:
			for w_v in Mc.entities.overlap(entity.global_position, prot):
				var w := w_v as McEntity
				if w == null or w == entity or w.def == null \
						or w.def.id != &"minecraft:wolf" \
						or not bool(w.data.get("tamed", false)) \
						or bool(w.data.get("sitting", false)) \
						or w.target() != null:
					continue
				w.data["target"] = entity

func _on_entity_spawned(e: McEntity) -> void:
	if e == null or e.def == null:
		return
	var kind: StringName = e.def.kind
	if kind == &"item" or kind == &"xp_orb":
		return
	_Variants.apply_on_spawn(e)
	_equip_spawned(e)
	var did: StringName = e.def.id
	if did == &"minecraft:polar_bear":
		var vis := e.find_child("Visual", true, false) as Node3D
		e.data["freeze_immune"] = true
		var baby := e.rng.randf() < 0.2
		if baby:
			e.data["baby"] = true
			if vis != null:
				vis.scale = Vector3(0.5, 0.5, 0.5)
	elif did == &"minecraft:horse" or did == &"minecraft:donkey":
		var hp := float(e.rng.randi_range(15, 30))
		e.data["max_health"] = hp
		e.data["require_saddle"] = false
		var mrng := RandomNumberGenerator.new()
		mrng.seed = hash([Mc.world.seed if Mc.world != null else 0,
			String(did), e.get_instance_id(), "mount"])
		if did == &"minecraft:horse":
			e.data["ride_speed"] = mrng.randf_range(0.225, 0.3375)
			e.data["jump_strength"] = mrng.randf_range(0.4, 0.7)
		else:
			e.data["ride_speed"] = 0.175
			e.data["jump_strength"] = 0.5
		e.heal(hp)
	elif _ZOMBIE_CALL.has(did):
		e.data["armor"] = 2.0
		if did == &"minecraft:zombie":
			var roll := RandomNumberGenerator.new()
			roll.seed = hash([Mc.world.seed if Mc.world != null else 0,
				String(did), e.get_instance_id()])
			if roll.randf() < 0.05:
				e.data["baby"] = true
				e.data["baby_speed_mult"] = 1.5
	elif did == &"minecraft:stray":
		e.data["proj_effects"] = [{"id": "minecraft:slowness", "duration": 600, "amplifier": 0}]
		e.data["freeze_immune"] = true
	elif did == &"minecraft:bogged":
		e.data["proj_effects"] = [{"id": "minecraft:poison", "duration": 80, "amplifier": 0}]
	elif did == &"minecraft:turtle" or did == &"minecraft:frog":
		e.data["amphibious"] = true
	elif did == &"minecraft:axolotl":
		e.data["dry_limit_ticks"] = 6000
	elif did == &"minecraft:dolphin":
		e.data["air_breather"] = true
		e.data["submerged_limit_ticks"] = 4800
		e.data["dry_limit_ticks"] = 2400
	elif did == _PILLAGER_ID:
		e.data["held_item"] = _CROSSBOW_ID
		_M7.on_pillager_spawned(e)
	elif did == _VILLAGER_ID:
		_assign_villager_job(e)
	elif did == _TRADER_ID:
		e.data["profession"] = "wandering_trader"
		e.data["level"] = 1

func _equip_spawned(e: McEntity) -> void:
	if _HELD_BOW_IDS.has(e.def.id):
		e.data["held_item"] = _BOW_ID
		return
	if e.def.id != _DROWNED_ID or e.data.has("held_item"):
		return
	var drng := RandomNumberGenerator.new()
	drng.seed = hash([Mc.world.seed if Mc.world != null else 0,
		String(e.def.id), e.get_instance_id(), "held_item"])
	if drng.randf() < _DROWNED_TRIDENT_ODDS:
		e.data["held_item"] = _TRIDENT_ID

func _is_lightning(source: Variant) -> bool:
	return source is Dictionary \
		and StringName(String((source as Dictionary).get("kind", ""))) == _LIGHTNING_KIND

func _convert_on_lightning(entity: McEntity) -> bool:
	if entity.def.id == _CREEPER_ID:
		_Variants.set_creeper_charged(entity, true)
		return true
	if entity.def.id == _MOOSHROOM_ID:
		_Variants.toggle_mooshroom_brown(entity)
		return true
	if entity.def.id == _VILLAGER_ID:
		var payload := {"persistent": bool(entity.data.get("persistent", false))}
		Mc.entities.spawn(_WITCH_ID, entity.global_position, payload)
		entity.data["no_loot"] = true
		entity.despawn(false)
		return true
	return false

func _on_entity_died(entity: McEntity, _cause: StringName) -> void:
	if entity == null or entity.def == null:
		return
	_M7.on_entity_died(entity)
	var next := &""
	if entity.def.id == &"minecraft:slime":
		next = &"minecraft:slime_medium"
	elif entity.def.id == &"minecraft:slime_medium":
		next = &"minecraft:slime_small"
	if next == &"":
		return
	var n := 2 + entity.rng.randi_range(0, 2)
	var by: Variant = entity.data.get("hurt_by")
	for i in n:
		var off := Vector3(entity.rng.randf_range(-1.0, 1.0), 0.1, entity.rng.randf_range(-1.0, 1.0))
		var payload := {}
		if is_instance_valid(by) and by is Node3D:
			payload["hurt_by"] = by
		Mc.entities.spawn(next, entity.global_position + off, payload)

func _on_heart_block_broken(pos: Vector3i, state: McBlockState, _player) -> void:
	if state == null or state.def_id != _CREAKING_HEART_ID:
		return
	_Eco.on_heart_broken(pos)

func _track_turtle_growth(e: McEntity) -> void:
	var baby := bool(e.data.get("baby", false))
	if not e.data.has("was_baby"):
		e.data["was_baby"] = baby
		return
	if bool(e.data.get("was_baby", false)) and not baby:
		e.data["was_baby"] = false
		_M5._drop_item(e, _TURTLE_SCUTE_ID, 1)

const _ZOMBIE_CALL: Dictionary = {
	&"minecraft:zombie": true,
	&"minecraft:zombie_villager": true,
	&"minecraft:husk": true,
	&"minecraft:drowned": true,
}

const _HELD_BOW_IDS: Dictionary = {
	&"minecraft:skeleton": true,
	&"minecraft:stray": true,
	&"minecraft:bogged": true,
}

const _FLINT := &"minecraft:flint_and_steel"
const _CREEPER_ID := &"minecraft:creeper"
const _ENDERMAN_ID := &"minecraft:enderman"
const _WITCH_ID := &"minecraft:witch"
const _CREAKING_ID := &"minecraft:creaking"
const _CREAKING_HEART_ID := &"minecraft:creaking_heart"
const _TURTLE_ID := &"minecraft:turtle"
const _TURTLE_SCUTE_ID := &"minecraft:turtle_scute"
const _ZOMBIE_VILLAGER_ID := &"minecraft:zombie_villager"
const _SKELETON_ID := &"minecraft:skeleton"
const _STRAY_ID := &"minecraft:stray"
const _BOGGED_ID := &"minecraft:bogged"
const _DROWNED_ID := &"minecraft:drowned"
const _MOOSHROOM_ID := &"minecraft:mooshroom"
const _VILLAGER_ID := &"minecraft:villager"
const _PILLAGER_ID := &"minecraft:pillager"
const _IRON_GOLEM_ID := &"minecraft:iron_golem"
const _TRADER_ID := &"minecraft:wandering_trader"
const _CROSSBOW_ID := &"minecraft:crossbow"
const _GOLEM_KNOCK_UP := 0.55
const _CURE_DESPAWN_DELAY := 40
const _TRADER_SPAN_KEY := &"wandering_trader_interval"
const _TRADER_SPAN_DEFAULT := 24000
const _TRADER_RETRY := 200
const _TRADER_MIN_DIST := 18.0
const _TRADER_MAX_DIST := 28.0
const _VILLAGE_SPAWNS: Array = [
	[&"minecraft:villager", Vector3(1.5, 1.0, 1.5)],
	[&"minecraft:villager", Vector3(-1.5, 1.0, 1.5)],
	[&"minecraft:cat", Vector3(-1.5, 1.0, -1.5)],
	[&"minecraft:iron_golem", Vector3(2.5, 1.0, -2.5)],
]
const _BOW_ID := &"minecraft:bow"
const _TRIDENT_ID := &"minecraft:trident"
const _LIGHTNING_KIND := &"lightning"
const _DROWNED_TRIDENT_ODDS := 0.15
const _POWDER_SNOW_ID := &"minecraft:powder_snow"
const _GAZE_DIST := 64.0
const _GAZE_DOT := 0.995
const _ANGER_TICKS := 600
const _CURE_SHIVER_A := Vector3(0.97, 1.03, 0.97)
const _CURE_SHIVER_B := Vector3(1.03, 0.97, 1.03)
const _SNOW_CONVERT_TICKS := 140

func _on_clock_mobs(n: int) -> void:
	if _music_mood == &"battle" and n >= _danger_until:
		_sync_music()
	if n % 10 != 0:
		return
	var p := Mc.game.player if Mc.game != null else null
	var has_player := p != null and is_instance_valid(p) and p.health > 0.0
	var fwd := Vector3.ZERO
	var eye := Vector3.ZERO
	if has_player:
		fwd = _player_look(p)
		eye = p.eye_pos()
	for e in Mc.entities.all():
		if not is_instance_valid(e) or e.def == null:
			continue
		if e.data.has("leashed_to"):
			_Eco.tick_leashed(e)
		if e.def.id == _TURTLE_ID:
			_track_turtle_growth(e)
		if has_player and e.def.id == _ENDERMAN_ID:
			_enderman_clock(e, p, fwd, eye, n)
		elif e.def.id == _ZOMBIE_VILLAGER_ID:
			_villager_clock(e, n)
		elif e.def.id == _SKELETON_ID:
			_skeleton_clock(e)
		elif e.def.id == &"minecraft:wolf" or e.def.id == &"minecraft:bee":
			_Variants.sync_mood_tint(e)
	_trader_clock(n, p)

func _enderman_clock(e: McEntity, p: McPlayer, fwd: Vector3, eye: Vector3,
		tick_n: int) -> void:
	if bool(e.data.get("angry", false)):
		var au := int(e.data.get("anger_until", 0))
		if au > 0 and tick_n > au:
			var tg := e.target()
			if tg == null or not is_instance_valid(tg) or not e.can_see(tg.global_position):
				e.data.erase("angry")
				e.data.erase("anger_until")
				if e.target() is McPlayer:
					e.data.erase("target")
		return
	var head := e.global_position + Vector3(0, e.def.hitbox.y * 0.9, 0)
	var to := head - eye
	if to.length() > _GAZE_DIST or to.length() < 0.01:
		return
	if fwd.dot(to / to.length()) <= _GAZE_DOT:
		return
	if not e.can_see(eye):
		return
	e.data["angry"] = true
	e.data["target"] = p
	e.data["anger_until"] = tick_n + _ANGER_TICKS

func _villager_clock(e: McEntity, tick_n: int) -> void:
	if not e.data.has("curing_until"):
		if e.data.has("curing_shiver"):
			e.data.erase("curing_shiver")
			e.data.erase("swell_vec")
		if bool(e.data.get("cured", false)) and e.data.has("cure_despawn_at") \
				and tick_n >= int(e.data["cure_despawn_at"]):
			e.despawn(false)
		return
	if tick_n >= int(e.data["curing_until"]):
		e.data["cured"] = true
		e.data.erase("curing_until")
		e.data.erase("curing_shiver")
		e.data.erase("swell_vec")
		e.data["no_loot"] = true
		_spawn_cured_villager(e)
		e.data["cure_despawn_at"] = tick_n + _CURE_DESPAWN_DELAY
		return
	e.data["curing_shiver"] = true
	e.data["swell_vec"] = _CURE_SHIVER_A if tick_n % 20 < 10 else _CURE_SHIVER_B

func _spawn_cured_villager(e: McEntity) -> void:
	if bool(e.data.get("cure_spawned", false)):
		return
	e.data["cure_spawned"] = true
	Mc.entities.spawn(_VILLAGER_ID, e.global_position,
		{"persistent": true, "profession": "farmer", "level": 1})

func _assign_villager_job(e: McEntity) -> void:
	if e.data.has("profession"):
		return
	var roll := RandomNumberGenerator.new()
	roll.seed = hash([Mc.world.seed if Mc.world != null else 0,
		String(e.def.id), e.get_instance_id(), "profession"])
	e.data["profession"] = "farmer" if roll.randf() < 0.5 else "weaponsmith"
	e.data["level"] = 1

func _trader_clock(n: int, p: McPlayer) -> void:
	if p == null or not is_instance_valid(p) or p.health <= 0.0:
		return
	if n < _trader_next:
		return
	var span := _TRADER_SPAN_DEFAULT
	var rule_cb := Mc.hooks.get_hook(&"rule")
	if rule_cb.is_valid():
		span = int(rule_cb.call(_TRADER_SPAN_KEY, _TRADER_SPAN_DEFAULT))
	for v in Mc.entities.overlap(p.global_position, 64.0, McEntities.LAYER_ENTITY):
		var near := v as McEntity
		if near != null and near.def != null and near.def.id == _TRADER_ID:
			_trader_next = n + span
			return
	var roll := RandomNumberGenerator.new()
	roll.seed = hash([Mc.world.seed if Mc.world != null else 0, n, "trader"])
	for i in 12:
		var ang := roll.randf() * TAU
		var dist := roll.randf_range(_TRADER_MIN_DIST, _TRADER_MAX_DIST)
		var pos := p.global_position + Vector3(cos(ang) * dist, 0, sin(ang) * dist)
		var cell := Vector3i(floori(pos.x), floori(pos.y), floori(pos.z))
		if Mc.world == null or not Mc.world.is_loaded(
				Mc.world.chunk_of(Vector3i(cell.x, 0, cell.z))):
			continue
		var ground := Mc.world.get_block(cell + Vector3i(0, -1, 0))
		var feet := Mc.world.get_block(cell)
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		if ground == null or ground.is_air() or feet == null or not feet.is_air() \
				or head == null or not head.is_air():
			continue
		var spawned := Mc.entities.spawn(_TRADER_ID,
			Vector3(float(cell.x) + 0.5, float(cell.y) + 0.1, float(cell.z) + 0.5), {})
		if spawned != null:
			_trader_next = n + span
			return
	_trader_next = n + _TRADER_RETRY

func _on_village_house_built(pos_v: Variant) -> void:
	if Mc.world == null or not (pos_v is Vector3i):
		return
	var pos := pos_v as Vector3i
	if _village_spawned.has(pos):
		return
	if not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		if not _village_pending.has(pos):
			_village_pending[pos] = true
		return
	_spawn_village_npcs(pos)

func _village_flush(cx: int, cz: int) -> void:
	for pos_v: Variant in _village_pending.keys():
		var pos := Vector3i(pos_v)
		if Mc.world.chunk_of(pos) == Vector2i(cx, cz):
			_spawn_village_npcs(pos)

func _spawn_village_npcs(pos: Vector3i) -> void:
	if _village_spawned.has(pos):
		return
	_village_spawned[pos] = true
	_village_pending.erase(pos)
	Mc.world.set_block_data(pos, {})
	for entry_v: Variant in _VILLAGE_SPAWNS:
		var entry: Array = entry_v
		Mc.entities.spawn(entry[0] as StringName, Vector3(pos) + (entry[1] as Vector3),
			{"persistent": true})

func _skeleton_clock(e: McEntity) -> void:
	var p := e.global_position
	var feet := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z)))
	if feet == null or feet.is_air() or feet.def_id != _POWDER_SNOW_ID:
		if e.data.has("snow_convert_ticks"):
			e.data.erase("snow_convert_ticks")
		return
	var sn := int(e.data.get("snow_convert_ticks", 0)) + 10
	e.data["snow_convert_ticks"] = sn
	if sn < _SNOW_CONVERT_TICKS:
		return
	Mc.entities.spawn(_STRAY_ID, e.global_position, {})
	e.despawn(false)

func _player_look(p: McPlayer) -> Vector3:
	for c in p.get_children():
		var cam := c as Camera3D
		if cam == null or not is_instance_valid(cam):
			continue
		var fwd := cam.global_transform.basis * Vector3(0, 0, -1)
		if absf(wrapf(cam.rotation.y, -PI, PI)) > PI * 0.5:
			fwd = -fwd
		return fwd
	return Basis(Vector3.UP, p.rotation.y) * Vector3(0, 0, -1)

func _tp_dodge(e: McEntity) -> void:
	var c := e.global_position
	for i in 24:
		var ang := e.rng.randf() * TAU
		var dist := 2.0 + e.rng.randf() * 6.0
		var pos := Vector3(c.x + cos(ang) * dist, c.y, c.z + sin(ang) * dist)
		var cell := Vector3i(floori(pos.x), floori(pos.y - 0.5), floori(pos.z))
		var ground := Mc.world.get_block(cell)
		if ground == null or ground.is_air():
			continue
		var gd := ground.def()
		if gd != null and (gd as McBlockDef).is_fluid:
			continue
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		var head2 := Mc.world.get_block(cell + Vector3i(0, 2, 0))
		if (head == null or head.is_air()) and (head2 == null or head2.is_air()):
			e.teleport(Vector3(pos.x, float(cell.y) + 1.0, pos.z))
			return

func _on_use_entity_flint(_player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if entity == null or not is_instance_valid(entity) or entity.def == null:
		return false
	if entity.def.id != _CREEPER_ID:
		return false
	if stack == null or stack.is_empty() \
			or StringName(String(stack.item_id)) != _FLINT:
		return false
	entity.data["primed"] = true
	entity.data["fuse"] = 0
	return true

func _furnace_wake(pos: Vector3i) -> void:
	if _ticking or _scheduled.has(pos):
		return
	var inv := Mc.world.get_container(pos)
	if inv == null:
		return
	var f: Dictionary = _furnaces.get(pos, {"burn_left": 0, "burn_max": 0, "cook": 0, "xp": 0.0})
	var burn_left := int(f.get("burn_left", 0))
	if burn_left <= 0 and not _furnace_can_start(inv):
		return
	_furnaces[pos] = f
	_furnace_watch(pos)
	_scheduled[pos] = Mc.clock.schedule(1, _tick_furnace.bind(pos))

func _furnace_can_start(inv: McInventory) -> bool:
	if inv.get_slot(1).is_empty():
		return false
	if Mc.recipes.fuel_ticks(inv.get_slot(1).item_id) <= 0:
		return false
	return _furnace_recipe(inv) != null

func _furnace_recipe(inv: McInventory) -> McRecipe:
	var input := inv.get_slot(0)
	if input.is_empty():
		return null
	var recipe := Mc.recipes.smelt_result(input.item_id)
	if recipe == null:
		return null
	var out := inv.get_slot(2)
	if not out.is_empty() and (out.item_id != recipe.result_id
			or not out.can_merge(Mc.items.stack(recipe.result_id, out.count + recipe.result_count))):
		return null
	return recipe

func _tick_furnace(pos: Vector3i) -> void:
	_scheduled.erase(pos)
	_ticking = true
	var inv := Mc.world.get_container(pos)
	if inv == null:
		_ticking = false
		return
	var f: Dictionary = _furnaces.get(pos, {"burn_left": 0, "burn_max": 0, "cook": 0, "xp": 0.0})
	var burn_left := int(f.get("burn_left", 0))
	var burn_max := int(f.get("burn_max", 0))
	var cook := int(f.get("cook", 0))
	var xp := float(f.get("xp", 0.0))
	if burn_left > 0:
		burn_left -= 1
	var recipe := _furnace_recipe(inv)
	if burn_left <= 0 and recipe != null and not inv.get_slot(1).is_empty():
		var ft := Mc.recipes.fuel_ticks(inv.get_slot(1).item_id)
		if ft > 0:
			burn_left = ft
			burn_max = ft
			var fuel := inv.get_slot(1)
			inv.set_slot(1, fuel.with_count(fuel.count - 1))
	recipe = _furnace_recipe(inv)
	if burn_left > 0 and recipe != null:
		cook += 1
		if cook >= recipe.cook_ticks:
			var out := inv.get_slot(2)
			if out.is_empty():
				inv.set_slot(2, Mc.items.stack(recipe.result_id, recipe.result_count))
			else:
				inv.set_slot(2, out.with_count(out.count + recipe.result_count))
			var input := inv.get_slot(0)
			inv.set_slot(0, input.with_count(input.count - 1))
			xp += recipe.xp
			cook = 0
	var st := Mc.world.get_block(pos)
	var want_lit := burn_left > 0
	if st != null and st.def() != null and (st.def() as McBlockDef).properties.has(&"lit") \
			and bool(st.get_prop(&"lit")) != want_lit:
		Mc.world.edit(pos, st.with({"lit": want_lit}), &"pack")
	var burn_ratio := float(burn_left) / float(maxi(burn_max, 1))
	var cook_ratio := 0.0
	if recipe != null:
		cook_ratio = float(cook) / float(maxi(recipe.cook_ticks, 1))
	Mc.events.emit(&"furnace_progress", [pos, burn_ratio, cook_ratio])
	f = {"burn_left": burn_left, "burn_max": burn_max, "cook": cook, "xp": xp}
	_furnaces[pos] = f
	var active := burn_left > 0
	if not active and _furnace_can_start(inv):
		active = true
	if active:
		_scheduled[pos] = Mc.clock.schedule(1, _tick_furnace.bind(pos))
	_ticking = false

func _furnaces_save() -> Dictionary:
	var out: Dictionary = {}
	for pos_v: Variant in _furnaces.keys():
		var pos := Vector3i(pos_v)
		var f: Dictionary = _furnaces[pos_v]
		out["%d,%d,%d" % [pos.x, pos.y, pos.z]] = [
			int(f.get("burn_left", 0)), int(f.get("burn_max", 0)),
			int(f.get("cook", 0)), float(f.get("xp", 0.0)),
		]
	return out

func _furnaces_load(data: Dictionary, _version: int) -> bool:
	_furnaces.clear()
	for key_v: Variant in data.keys():
		var parts := String(key_v).split(",")
		var arr_v: Variant = data[key_v]
		if parts.size() != 3 or not (arr_v is Array) or (arr_v as Array).size() < 4:
			push_warning("vanilla: furnaces 片段键坏（%s），跳过" % String(key_v))
			continue
		var arr: Array = arr_v
		_furnaces[Vector3i(int(parts[0]), int(parts[1]), int(parts[2]))] = {
			"burn_left": int(arr[0]), "burn_max": int(arr[1]),
			"cook": int(arr[2]), "xp": float(arr[3]),
		}
	return true
