extends McGenerator

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _Planner := preload("res://packs/vanilla/gen/structure_planner.gd")
const _Sampler := preload("res://packs/vanilla/gen/overworld_sampler.gd")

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

var _pf_tid: int = -1
var _pf_chunk: Vector2i = Vector2i(-2147483647, -2147483647)
var _pf_box: Dictionary = {}
var _keep_sampler: RefCounted = null

func _init() -> void:
	stage = &"structure"
	priority = 10
	var cb := Mc.hooks.get_hook(&"rule")
	if cb.is_valid():
		var cfg_v: Variant = cb.call(&"structure_templates", {})
		if cfg_v is Dictionary:
			_Planner.prewarm(cfg_v as Dictionary)

func apply(_chunk_pos: Vector2i, _world: McWorld, _rng: RandomNumberGenerator) -> void:
	pass

func _stamps_ctx(chunk_pos: Vector2i, world: McWorld) -> Dictionary:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	if not rule_cb.is_valid():
		return {}
	if String(rule_cb.call(&"worldgen_profile", "")) != "overworld":
		return {}
	var table_v: Variant = rule_cb.call(&"structure_spacing", {})
	if not (table_v is Dictionary):
		return {}
	var cfg_v: Variant = rule_cb.call(&"structure_templates", {})
	if not (cfg_v is Dictionary):
		return {}
	var sampler := _Sampler.new(world.seed)
	return {
		"chunk": chunk_pos, "seed": world.seed, "table": table_v, "cfg": cfg_v,
		"sampler": sampler,
		"height": Callable(_Sampler, "bound_height").bind(sampler),
		"biome": Callable(_Sampler, "bound_biome").bind(sampler),
	}

func cancel_prefetch() -> void:
	if _pf_tid >= 0:
		WorkerThreadPool.wait_for_task_completion(_pf_tid)
		_pf_tid = -1
	_pf_box = {}

func prefetch(chunk_pos: Vector2i, world: McWorld) -> void:
	if Mc.game == null or Mc.game.player == null:
		return
	cancel_prefetch()
	var ctx := _stamps_ctx(chunk_pos, world)
	if ctx.is_empty():
		return
	var box := {"res": {}}
	_pf_box = box
	_pf_chunk = chunk_pos
	_pf_tid = WorkerThreadPool.add_task(func() -> void:
		box["res"] = _plan_stamps_ctx(ctx))

func stamps(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> Array:
	if _pf_tid >= 0:
		WorkerThreadPool.wait_for_task_completion(_pf_tid)
		_pf_tid = -1
		var matched := _pf_chunk == chunk_pos
		var pf_res: Dictionary = _pf_box.get("res", {})
		_pf_box = {}
		if matched and not pf_res.is_empty():
			_keep_sampler = pf_res.get("sampler")
			_apply_side(world, pf_res.get("side", []))
			return pf_res.get("requests", [])
	var ctx := _stamps_ctx(chunk_pos, world)
	if ctx.is_empty():
		return []
	var res := _plan_stamps_ctx(ctx)
	_keep_sampler = res.get("sampler")
	_apply_side(world, res.get("side", []))
	return res.get("requests", [])

func _plan_stamps_ctx(ctx: Dictionary) -> Dictionary:
	var chunk_pos: Vector2i = ctx["chunk"]
	var wseed: int = int(ctx["seed"])
	var table: Dictionary = ctx["table"]
	var cfg: Dictionary = ctx["cfg"]
	var height: Callable = ctx["height"]
	var biome_cb: Callable = ctx["biome"]
	var out: Array = []
	var side: Array = []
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
				out.append_array(_for_start(String(def["kind"]), def, wseed, sc, chunk_pos, cfg,
					height, biome_cb, side))
	return {"requests": out, "side": side, "sampler": ctx.get("sampler")}

static func _apply_side(world: McWorld, side_v: Variant) -> void:
	if not (side_v is Array):
		return
	for center_v: Variant in (side_v as Array):
		var center: Vector3i = center_v
		world.set_block_data(center, {"village_spawn": true})
		Mc.events.emit(&"vanilla:village_house", [center])

static func _terrain(wx: int, wz: int, p_seed: int) -> int:
	var hs: PackedInt32Array = _Biomes.chunk_heights(p_seed, Vector2i(wx >> 4, wz >> 4))
	return int(hs[((wx & 15) << 4) + (wz & 15)])

func _for_start(kind: String, def: Dictionary, wseed: int, sc: Vector2i, chunk_pos: Vector2i,
		cfg: Dictionary, height: Callable, biome_cb: Callable, side: Array) -> Array:
	if kind == "pyramid" or kind == "mineshaft":
		return _boxes_start(kind, def, wseed, sc, cfg, height, biome_cb)
	var plan := _Planner.plan(kind, wseed, sc, cfg, height, biome_cb)
	if plan.is_empty():
		return []
	var center: Vector3i = plan["center"]
	if kind == "village" and (center.x >> 4) == chunk_pos.x and (center.z >> 4) == chunk_pos.y:
		side.append(center)
	return plan["requests"]

func _boxes_start(kind: String, def: Dictionary, wseed: int, sc: Vector2i, cfg: Dictionary,
		height: Callable, biome_cb: Callable) -> Array:
	var ax: int = sc.x << 4
	var az: int = sc.y << 4
	var by := _MINE_SHAFT_Y
	var allow: Array = def.get("allow", [])
	if kind == "pyramid":
		by = int(height.call(ax, az)) + 1
		if not allow.has(String(biome_cb.call(ax, az))):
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
