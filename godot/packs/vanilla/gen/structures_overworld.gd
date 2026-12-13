extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")
const _AirState := preload("res://mc_engine/public/mc_block_state.gd")

const _MINE_SHAFT_Y: int = -16

const _DEFS: Array = [
	{"kind": "pyramid", "key": "desert_pyramid", "allow": [&"minecraft:desert"], "forbid": []},
	{"kind": "house", "key": "village_house",
		"allow": [&"minecraft:plains", &"minecraft:savanna"], "forbid": []},
	{"kind": "portal", "key": "ruined_portal", "allow": [],
		"forbid": [&"minecraft:ocean", &"minecraft:river"]},
	{"kind": "mineshaft", "key": "mineshaft", "allow": [], "forbid": []},
]

const _LOOT_PYRAMID: Array = [
	[0.5, "minecraft:bone", 2, 5],
	[0.5, "minecraft:rotten_flesh", 2, 5],
	[0.5, "minecraft:string", 1, 3],
	[0.5, "minecraft:gunpowder", 1, 4],
	[0.25, "minecraft:spider_eye", 1, 2],
	[0.25, "minecraft:iron_ingot", 1, 3],
	[0.1, "minecraft:golden_apple", 1, 1],
]

const _LOOT_HOUSE: Array = [
	[0.6, "minecraft:bread", 1, 3],
	[0.4, "minecraft:apple", 1, 2],
	[0.3, "minecraft:wheat_seeds", 1, 2],
	[0.3, "minecraft:torch", 1, 4],
]

const _LOOT_PORTAL: Array = [
	[0.6, "minecraft:flint", 1, 2],
	[0.5, "minecraft:iron_ingot", 1, 2],
	[0.4, "minecraft:glowstone_dust", 1, 3],
	[0.4, "minecraft:oak_planks", 1, 4],
]

const _LOOT_MINESHAFT: Array = [
	[0.6, "minecraft:coal", 2, 5],
	[0.4, "minecraft:iron_ingot", 1, 3],
	[0.4, "minecraft:bread", 1, 2],
	[0.3, "minecraft:lapis_lazuli", 1, 3],
	[0.3, "minecraft:redstone", 1, 3],
]

func _init() -> void:
	stage = &"structure"
	priority = 10

func apply(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> void:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	if not rule_cb.is_valid():
		return
	if String(rule_cb.call(&"worldgen_profile", "")) != "overworld":
		return
	var table_v: Variant = rule_cb.call(&"structure_spacing", {})
	if not (table_v is Dictionary):
		return
	var table: Dictionary = table_v
	var wseed: int = world.seed
	for def_v: Variant in _DEFS:
		var def: Dictionary = def_v
		var cfg_v: Variant = table.get(String(def["key"]))
		if not (cfg_v is Dictionary):
			continue
		var cfg: Dictionary = cfg_v
		var spacing := int(cfg.get("spacing", 0))
		if spacing <= 0:
			continue
		var base := Vector2i(_floor_div(chunk_pos.x, spacing), _floor_div(chunk_pos.y, spacing))
		for dcx in range(-1, 2):
			for dcz in range(-1, 2):
				var sc := _grid_start(wseed, base + Vector2i(dcx, dcz), spacing,
					int(cfg.get("separation", 0)), int(cfg.get("salt", 0)))
				if absi(sc.x - chunk_pos.x) > 1 or absi(sc.y - chunk_pos.y) > 1:
					continue
				_apply_start(def, sc, chunk_pos, world, wseed)

func _apply_start(def: Dictionary, sc: Vector2i, chunk_pos: Vector2i, world: McWorld,
		wseed: int) -> void:
	var kind := String(def["kind"])
	var ax: int = sc.x << 4
	var az: int = sc.y << 4
	var by := _base_y(kind, wseed, ax, az)
	if not _biome_ok(def, world, chunk_pos, sc, by):
		return
	_apply_pieces(_pieces(kind, wseed, ax, az, by), chunk_pos, world)
	if kind == "house" and chunk_pos == sc:
		var center := Vector3i(ax, by, az)
		world.set_block_data(center, {"village_spawn": true})
		Mc.events.emit(&"vanilla:village_house", [center])

func _base_y(kind: String, wseed: int, ax: int, az: int) -> int:
	if kind == "mineshaft":
		return _MINE_SHAFT_Y
	return _Noise.height_at(wseed, ax, az) + 1

func _biome_ok(def: Dictionary, world: McWorld, chunk_pos: Vector2i, sc: Vector2i,
		by: int) -> bool:
	var allow: Array = def["allow"]
	var forbid: Array = def["forbid"]
	if allow.is_empty() and forbid.is_empty():
		return true
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var b := world.get_biome(Vector3i(clampi(sc.x << 4, ox, ox + 15), by,
		clampi(sc.y << 4, oz, oz + 15)))
	if b == &"":
		b = &"minecraft:plains"
	if not allow.is_empty() and not allow.has(b):
		return false
	return not forbid.has(b)

func _pieces(kind: String, wseed: int, ax: int, az: int, by: int) -> Array:
	match kind:
		"pyramid":
			return _pyramid_pieces(ax, az, by)
		"house":
			return _house_pieces(ax, az, by)
		"portal":
			return _portal_pieces(wseed, ax, az, by)
		"mineshaft":
			return _mineshaft_pieces(ax, az)
	return []

func _pyramid_pieces(ax: int, az: int, by: int) -> Array:
	var pieces: Array = []
	var sand := &"minecraft:sandstone"
	for dy in range(12):
		var e: int = 10 - (dy >> 1)
		pieces.append(_box(Vector3i(ax - e, by + dy, az - e), Vector3i(ax + e, by + dy, az + e),
			sand))
	pieces.append(_box(Vector3i(ax - 2, by + 1, az - 2), Vector3i(ax + 2, by + 3, az + 2), &""))
	pieces.append(_cell(Vector3i(ax, by + 1, az), &"minecraft:chest", {}, _LOOT_PYRAMID))
	pieces.append(_cell(Vector3i(ax + 2, by + 1, az + 2), &"minecraft:torch"))
	pieces.append(_cell(Vector3i(ax - 2, by + 1, az - 2), &"minecraft:torch"))
	return pieces

func _house_pieces(ax: int, az: int, by: int) -> Array:
	var pieces: Array = []
	var planks := &"minecraft:oak_planks"
	var fence := &"minecraft:oak_fence"
	var posts := [Vector2i(-4, -4), Vector2i(4, -4), Vector2i(-4, 4), Vector2i(4, 4)]
	pieces.append(_box(Vector3i(ax - 4, by, az - 4), Vector3i(ax + 4, by, az + 4),
		&"minecraft:cobblestone"))
	pieces.append(_box(Vector3i(ax - 4, by + 1, az - 4), Vector3i(ax + 4, by + 4, az - 4), planks))
	pieces.append(_box(Vector3i(ax - 4, by + 1, az + 4), Vector3i(ax + 4, by + 4, az + 4), planks))
	pieces.append(_box(Vector3i(ax - 4, by + 1, az - 4), Vector3i(ax - 4, by + 4, az + 4), planks))
	pieces.append(_box(Vector3i(ax + 4, by + 1, az - 4), Vector3i(ax + 4, by + 4, az + 4), planks))
	for c: Vector2i in posts:
		pieces.append(_box(Vector3i(ax + c.x, by + 1, az + c.y), Vector3i(ax + c.x, by + 4, az + c.y),
			&"minecraft:oak_log", {&"axis": &"y"}))
	pieces.append(_box(Vector3i(ax - 4, by + 5, az - 4), Vector3i(ax + 4, by + 5, az + 4), planks))
	pieces.append(_box(Vector3i(ax - 4, by + 6, az - 4), Vector3i(ax + 4, by + 6, az - 4), fence))
	pieces.append(_box(Vector3i(ax - 4, by + 6, az + 4), Vector3i(ax + 4, by + 6, az + 4), fence))
	pieces.append(_box(Vector3i(ax - 4, by + 6, az - 4), Vector3i(ax - 4, by + 6, az + 4), fence))
	pieces.append(_box(Vector3i(ax + 4, by + 6, az - 4), Vector3i(ax + 4, by + 6, az + 4), fence))
	pieces.append(_box(Vector3i(ax - 3, by + 1, az - 3), Vector3i(ax + 3, by + 4, az + 3), &""))
	pieces.append(_cell(Vector3i(ax - 4, by + 2, az), &"minecraft:glass"))
	pieces.append(_cell(Vector3i(ax + 4, by + 2, az), &"minecraft:glass"))
	pieces.append(_cell(Vector3i(ax, by + 2, az - 4), &"minecraft:glass"))
	pieces.append(_cell(Vector3i(ax, by + 2, az + 4), &"minecraft:glass"))
	pieces.append(_cell(Vector3i(ax, by + 1, az + 4), &"minecraft:oak_door", {&"facing": &"south"}))
	pieces.append(_cell(Vector3i(ax - 2, by + 1, az - 2), &"minecraft:crafting_table"))
	pieces.append(_cell(Vector3i(ax + 2, by + 1, az - 2), &"minecraft:chest", {}, _LOOT_HOUSE))
	pieces.append(_cell(Vector3i(ax, by + 1, az), &"minecraft:torch"))
	return pieces

func _portal_pieces(wseed: int, ax: int, az: int, by: int) -> Array:
	var pieces: Array = []
	var phase := posmod(hash([wseed, ax, az, &"ruined_portal"]), 3)
	var corners := [Vector2i(-6, -5), Vector2i(6, -5), Vector2i(-6, 5), Vector2i(6, 5)]
	pieces.append(_box(Vector3i(ax - 6, by, az - 5), Vector3i(ax + 6, by, az + 5),
		&"minecraft:cobblestone"))
	for c: Vector2i in corners:
		pieces.append(_cell(Vector3i(ax + c.x, by, az + c.y), &""))
	pieces.append(_box(Vector3i(ax - 1, by, az - 1), Vector3i(ax + 1, by, az + 1),
		&"minecraft:lava"))
	for dx in range(-6, 7):
		for dz in range(-5, 6):
			if absi(dx) <= 1 and absi(dz) <= 1:
				continue
			if posmod(hash([wseed, ax, az, dx, dz]), 4) == 0:
				pieces.append(_cell(Vector3i(ax + dx, by, az + dz), &"minecraft:mossy_cobblestone"))
	for dx in range(-3, 4):
		for dy in range(1, 7):
			if not (absi(dx) == 3 or dy == 1 or dy == 6):
				continue
			if posmod(hash([wseed, ax, az, dx, dy]), 3) == phase:
				continue
			pieces.append(_cell(Vector3i(ax + dx, by + dy, az), &"minecraft:obsidian"))
	pieces.append(_box(Vector3i(ax - 2, by + 2, az), Vector3i(ax + 2, by + 5, az), &""))
	pieces.append(_cell(Vector3i(ax - 5, by + 1, az - 2), &"minecraft:gold_block"))
	pieces.append(_cell(Vector3i(ax + 4, by + 1, az + 2), &"minecraft:chest", {}, _LOOT_PORTAL))
	pieces.append(_cell(Vector3i(ax + 4, by + 1, az - 2), &"minecraft:torch"))
	return pieces

func _mineshaft_pieces(ax: int, az: int) -> Array:
	var by := _MINE_SHAFT_Y
	var pieces: Array = []
	var planks := &"minecraft:oak_planks"
	var log_post := {&"axis": &"y"}
	pieces.append(_box(Vector3i(ax - 12, by, az - 2), Vector3i(ax + 11, by, az + 2), planks))
	pieces.append(_box(Vector3i(ax - 12, by + 5, az - 1), Vector3i(ax + 11, by + 5, az + 1), planks))
	pieces.append(_box(Vector3i(ax - 12, by + 1, az - 1), Vector3i(ax + 11, by + 4, az + 1), &""))
	for sx in range(-12, 12, 4):
		pieces.append(_box(Vector3i(ax + sx, by + 1, az - 2), Vector3i(ax + sx, by + 4, az - 2),
			&"minecraft:oak_log", log_post))
		pieces.append(_box(Vector3i(ax + sx, by + 1, az + 2), Vector3i(ax + sx, by + 4, az + 2),
			&"minecraft:oak_log", log_post))
	for sx in range(-12, 12, 8):
		pieces.append(_cell(Vector3i(ax + sx, by + 1, az), &"minecraft:torch"))
	pieces.append(_cell(Vector3i(ax + 6, by + 1, az), &"minecraft:chest", {}, _LOOT_MINESHAFT))
	return pieces

func _apply_pieces(pieces: Array, chunk_pos: Vector2i, world: McWorld) -> void:
	var cache := {}
	var air := _AirState.new()
	for piece_v: Variant in pieces:
		var piece: Dictionary = piece_v
		var clip := _clip_box(piece["min"], piece["max"], chunk_pos)
		if not bool(clip["hit"]):
			continue
		var cmin: Vector3i = clip["min"]
		var cmax: Vector3i = clip["max"]
		var id: StringName = piece["id"]
		var st: McBlockState = null
		if id != &"":
			st = _resolve(cache, id, piece.get("props", {}))
		for y in range(cmin.y, cmax.y + 1):
			for x in range(cmin.x, cmax.x + 1):
				for z in range(cmin.z, cmax.z + 1):
					var pos := Vector3i(x, y, z)
					if world.chunk_of(pos) != chunk_pos:
						continue
					world.edit(pos, air if st == null else st, &"generation")
					var loot: Array = piece.get("loot", [])
					if not loot.is_empty():
						Mc.clock.schedule(1, _fill_loot.bind(pos, loot))

func _resolve(cache: Dictionary, id: StringName, props: Dictionary) -> McBlockState:
	var key: Array = [id, props]
	if cache.has(key):
		return cache[key]
	var st := Mc.blocks.state(id, props)
	cache[key] = st
	return st

func _fill_loot(pos: Vector3i, table: Array) -> void:
	if Mc.world == null or not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		return
	var st := Mc.world.get_block(pos)
	if st == null or st.def_id != &"minecraft:chest":
		return
	var inv := Mc.world.get_container(pos)
	if inv == null:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([Mc.world.seed, pos.x, pos.y, pos.z])
	var slot := 0
	for entry_v: Variant in table:
		var entry: Array = entry_v
		if rng.randf() >= float(entry[0]):
			continue
		var n := int(entry[2]) + rng.randi_range(0, maxi(int(entry[3]) - int(entry[2]), 0))
		inv.set_slot(slot % inv.size, Mc.items.stack(StringName(String(entry[1])), n))
		slot += 1

func _box(min_p: Vector3i, max_p: Vector3i, id: StringName, props: Dictionary = {}) -> Dictionary:
	return {"min": min_p, "max": max_p, "id": id, "props": props}

func _cell(pos: Vector3i, id: StringName, props: Dictionary = {}, loot: Array = []) -> Dictionary:
	return {"min": pos, "max": pos, "id": id, "props": props, "loot": loot}

func _grid_start(world_seed: int, cell: Vector2i, spacing: int, separation: int,
		salt: int) -> Vector2i:
	if spacing <= 0:
		return Vector2i(cell.x * spacing, cell.y * spacing)
	var span := clampi(spacing - separation, 1, spacing)
	var h := hash([world_seed, cell.x, cell.y, salt])
	return Vector2i(cell.x * spacing + posmod(h, span), cell.y * spacing + posmod(hash([h]), span))

func _clip_box(min_p: Vector3i, max_p: Vector3i, chunk_pos: Vector2i) -> Dictionary:
	var x0: int = maxi(min_p.x, chunk_pos.x << 4)
	var x1: int = mini(max_p.x, (chunk_pos.x << 4) + 15)
	var z0: int = maxi(min_p.z, chunk_pos.y << 4)
	var z1: int = mini(max_p.z, (chunk_pos.y << 4) + 15)
	if x0 > x1 or z0 > z1:
		return {"hit": false, "min": Vector3i.ZERO, "max": Vector3i.ZERO}
	return {"hit": true, "min": Vector3i(x0, min_p.y, z0), "max": Vector3i(x1, max_p.y, z1)}

@warning_ignore("integer_division")
func _floor_div(v: int, m: int) -> int:
	var q := v / m
	if v % m != 0 and (v < 0) != (m < 0):
		q -= 1
	return q
