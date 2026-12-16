extends McGenerator

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _Planner := preload("res://packs/vanilla/gen/structure_planner.gd")

const _MINE_SHAFT_Y: int = -16

const _DEFS: Array = [
	{"kind": "pyramid", "key": "desert_pyramid", "reach": 1, "allow": [&"minecraft:desert"]},
	{"kind": "village", "key": "village", "reach": 3},
	{"kind": "igloo", "key": "igloo", "reach": 1},
	{"kind": "pillager_outpost", "key": "pillager_outpost", "reach": 3},
	{"kind": "ruined_portal", "key": "ruined_portal", "reach": 1},
	{"kind": "mineshaft", "key": "mineshaft", "reach": 1},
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

func apply(_chunk_pos: Vector2i, _world: McWorld, _rng: RandomNumberGenerator) -> void:
	pass

func stamps(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> Array:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	if not rule_cb.is_valid():
		return []
	if String(rule_cb.call(&"worldgen_profile", "")) != "overworld":
		return []
	var table_v: Variant = rule_cb.call(&"structure_spacing", {})
	if not (table_v is Dictionary):
		return []
	var cfg_v: Variant = rule_cb.call(&"structure_templates", {})
	var cfg: Dictionary = cfg_v if cfg_v is Dictionary else {}
	var table: Dictionary = table_v
	var wseed: int = world.seed
	var height: Callable = _terrain.bind(wseed)
	var out: Array = []
	for def_v: Variant in _DEFS:
		var def: Dictionary = def_v
		var sp_v: Variant = table.get(String(def["key"]))
		if not (sp_v is Dictionary):
			continue
		var sp: Dictionary = sp_v
		var spacing := int(sp.get("spacing", 0))
		if spacing <= 0:
			continue
		var reach := int(def["reach"])
		var base := Vector2i(_floor_div(chunk_pos.x, spacing), _floor_div(chunk_pos.y, spacing))
		for dcx in range(-reach, reach + 1):
			for dcz in range(-reach, reach + 1):
				var sc := _grid_start(wseed, base + Vector2i(dcx, dcz), spacing,
					int(sp.get("separation", 0)), int(sp.get("salt", 0)))
				if absi(sc.x - chunk_pos.x) > reach or absi(sc.y - chunk_pos.y) > reach:
					continue
				out.append_array(_for_start(String(def["kind"]), def, wseed, sc, chunk_pos, world,
					cfg, height))
	return out

static func _terrain(wx: int, wz: int, p_seed: int) -> int:
	return _Biomes.height_at(p_seed, wx, wz)

func _for_start(kind: String, def: Dictionary, wseed: int, sc: Vector2i, chunk_pos: Vector2i,
		world: McWorld, cfg: Dictionary, height: Callable) -> Array:
	if kind == "pyramid" or kind == "mineshaft":
		return _boxes_start(kind, def, wseed, sc, cfg, height)
	var plan := _Planner.plan(kind, wseed, sc, cfg, height)
	if plan.is_empty():
		return []
	var center: Vector3i = plan["center"]
	if kind == "village" and world.chunk_of(center) == chunk_pos:
		world.set_block_data(center, {"village_spawn": true})
		Mc.events.emit(&"vanilla:village_house", [center])
	return plan["requests"]

func _boxes_start(kind: String, def: Dictionary, wseed: int, sc: Vector2i, cfg: Dictionary,
		height: Callable) -> Array:
	var ax: int = sc.x << 4
	var az: int = sc.y << 4
	var by := _MINE_SHAFT_Y
	var allow: Array = def.get("allow", [])
	if kind == "pyramid":
		by = _Biomes.height_at(wseed, ax, az) + 1
		if not allow.has(String(_Biomes.biome_at(wseed, ax, az))):
			return []
	var pieces := _pyramid_pieces(ax, az, by) if kind == "pyramid" else _mineshaft_pieces(ax, az)
	var built := _Planner.box_template("vanilla:" + kind, pieces)
	var req := {
		"template": built, "name": "vanilla:" + kind, "origin": built["origin"], "rot": 0, "mirror": "",
		"loot": {"pyramid": _pool(_LOOT_PYRAMID), "mineshaft": _pool(_LOOT_MINESHAFT)},
	}
	if kind == "pyramid":
		req["ground"] = {"mode": "floor", "fill": "minecraft:sandstone",
			"depth": int(cfg.get("foundation_depth", 8)), "height": height}
	return [req]

func _pool(table: Array) -> Array:
	var out: Array = []
	for row: Array in table:
		out.append({"rolls": [1, 1], "chance": float(row[0]),
			"entries": [{"item": row[1], "weight": 1, "chance": 1.0, "min": row[2], "max": row[3]}]})
	return out

func _pyramid_pieces(ax: int, az: int, by: int) -> Array:
	var pieces: Array = []
	var sand := &"minecraft:sandstone"
	for dy in range(12):
		var e: int = 10 - (dy >> 1)
		pieces.append(_box(Vector3i(ax - e, by + dy, az - e), Vector3i(ax + e, by + dy, az + e),
			sand))
	pieces.append(_box(Vector3i(ax - 2, by + 1, az - 2), Vector3i(ax + 2, by + 3, az + 2), &""))
	pieces.append(_cell(Vector3i(ax, by + 1, az), &"minecraft:chest", "pyramid"))
	pieces.append(_cell(Vector3i(ax + 2, by + 1, az + 2), &"minecraft:torch"))
	pieces.append(_cell(Vector3i(ax - 2, by + 1, az - 2), &"minecraft:torch"))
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
	pieces.append(_cell(Vector3i(ax + 6, by + 1, az), &"minecraft:chest", "mineshaft"))
	return pieces

func _box(min_p: Vector3i, max_p: Vector3i, id: StringName, props: Dictionary = {}) -> Dictionary:
	return {"min": min_p, "max": max_p, "id": id, "props": props}

func _cell(pos: Vector3i, id: StringName, loot: String = "") -> Dictionary:
	return {"min": pos, "max": pos, "id": id, "props": {}, "loot": loot}

func _grid_start(world_seed: int, cell: Vector2i, spacing: int, separation: int,
		salt: int) -> Vector2i:
	if spacing <= 0:
		return Vector2i(cell.x * spacing, cell.y * spacing)
	var span := clampi(spacing - separation, 1, spacing)
	var h := hash([world_seed, cell.x, cell.y, salt])
	return Vector2i(cell.x * spacing + posmod(h, span), cell.y * spacing + posmod(hash([h]), span))

@warning_ignore("integer_division")
func _floor_div(v: int, m: int) -> int:
	var q := v / m
	if v % m != 0 and (v < 0) != (m < 0):
		q -= 1
	return q
