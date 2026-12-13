extends McGenerator

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")

const _SCRIPT_KEY: String = "res://packs/vanilla/gen/trees_biomes.gd"
const _SEA_LEVEL: int = 63

const _SPECIES: Dictionary = {
	"oak": {"log": &"minecraft:oak_log", "leaf": &"minecraft:oak_leaves", "h": [4, 6], "shape": "round"},
	"birch": {"log": &"minecraft:birch_log", "leaf": &"minecraft:birch_leaves", "h": [5, 7], "shape": "round"},
	"jungle": {"log": &"minecraft:jungle_log", "leaf": &"minecraft:jungle_leaves", "h": [8, 11], "shape": "big"},
	"dark_oak": {"log": &"minecraft:dark_oak_log", "leaf": &"minecraft:dark_oak_leaves", "h": [5, 7], "shape": "big"},
	"pale_oak": {"log": &"minecraft:pale_oak_log", "leaf": &"minecraft:pale_oak_leaves", "h": [5, 7], "shape": "big"},
	"spruce": {"log": &"minecraft:spruce_log", "leaf": &"minecraft:spruce_leaves", "h": [6, 9], "shape": "cone"},
	"acacia": {"log": &"minecraft:acacia_log", "leaf": &"minecraft:acacia_leaves", "h": [4, 6], "shape": "flat"},
	"cactus": {"log": &"minecraft:cactus", "leaf": &"", "h": [1, 3], "shape": "cactus"},
	"bamboo": {"log": &"minecraft:bamboo", "leaf": &"", "h": [4, 10], "shape": "cactus"},
}

const _BIOME_SPECIES: Dictionary = {
	&"minecraft:plains": ["oak"],
	&"minecraft:forest": ["oak", "birch"],
	&"minecraft:birch_forest": ["birch"],
	&"minecraft:taiga": ["spruce"],
	&"minecraft:snowy_plains": ["spruce"],
	&"minecraft:savanna": ["acacia"],
	&"minecraft:jungle": ["jungle"],
	&"minecraft:swamp": ["dark_oak"],
	&"minecraft:desert": ["cactus"],
	&"minecraft:pale_garden": ["pale_oak"],
}

const _BIOME_COUNTS: Dictionary = {
	&"minecraft:plains": [0, 2],
	&"minecraft:forest": [4, 6],
	&"minecraft:birch_forest": [4, 6],
	&"minecraft:taiga": [4, 6],
	&"minecraft:snowy_plains": [0, 1],
	&"minecraft:savanna": [1, 3],
	&"minecraft:jungle": [5, 8],
	&"minecraft:swamp": [1, 3],
	&"minecraft:desert": [1, 3],
	&"minecraft:pale_garden": [4, 7],
}

func _init() -> void:
	stage = &"decorate"
	priority = 25

static var _pos_cache_seed: int = -999999999
static var _pos_cache: Dictionary = {}

static func tree_positions_for(p_seed: int, cx: int, cz: int) -> Array:
	if _pos_cache_seed != p_seed:
		_pos_cache_seed = p_seed
		_pos_cache.clear()
	var ck := Vector2i(cx, cz)
	if _pos_cache.has(ck):
		return _pos_cache[ck]
	if _pos_cache.size() > 256:
		_pos_cache.clear()
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([p_seed, cx, cz, _SCRIPT_KEY])
	var counts: Array = _BIOME_COUNTS.get(
		_Biomes.biome_at(p_seed, (cx << 4) + 8, (cz << 4) + 8), [0, 0])
	var n: int = rng.randi_range(int(counts[0]), int(counts[1]))
	var out: Array = []
	for i in range(n):
		var lx: int = rng.randi_range(0, 15)
		var lz: int = rng.randi_range(0, 15)
		var wx: int = (cx << 4) + lx
		var wz: int = (cz << 4) + lz
		var base: int = _Biomes.height_at(p_seed, wx, wz)
		if base <= _SEA_LEVEL:
			continue
		var species: Array = _BIOME_SPECIES.get(_Biomes.biome_at(p_seed, wx, wz), [])
		if species.is_empty():
			continue
		var tr := RandomNumberGenerator.new()
		tr.seed = hash([p_seed, cx, cz, i, _SCRIPT_KEY])
		var kind: String = String(species[0])
		if species.size() > 1:
			kind = String(species[tr.randi_range(0, species.size() - 1)])
		var spec: Dictionary = _SPECIES[kind]
		var t := {"lx": lx, "lz": lz, "base": base, "kind": kind, "corners": [],
			"th": tr.randi_range(int(spec["h"][0]), int(spec["h"][1])), "lean": [0, 0]}
		var shape: String = String(spec["shape"])
		if shape == "flat":
			var dirs: Array = [[1, 0], [-1, 0], [0, 1], [0, -1]]
			t["lean"] = dirs[tr.randi_range(0, 3)]
			for k in range(4):
				t["corners"].append(tr.randf() < 0.5)
		elif shape != "cone":
			for k in range(8):
				t["corners"].append(tr.randf() < 0.5)
		out.append(t)
	_pos_cache[ck] = out
	return out

static func _ring(out: Array[Vector3i], cx: int, y: int, cz: int, r: int, mode: String,
		c0: int, corners: Array) -> void:
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			if absi(dx) == r and absi(dz) == r and r > 0:
				if mode == "none":
					continue
				if mode == "rng":
					var ci: int = (0 if dx < 0 else 1) + (0 if dz < 0 else 2)
					if ci >= corners.size() or bool(corners[c0 + ci]):
						continue
			out.append(Vector3i(cx + dx, y, cz + dz))

static func tree_cells(t: Dictionary, nc: Vector2i) -> Dictionary:
	var tx: int = (nc.x << 4) + int(t.lx)
	var tz: int = (nc.y << 4) + int(t.lz)
	var base: int = int(t.base)
	var th: int = int(t.th)
	var shape: String = String(_SPECIES[t.kind]["shape"])
	var lean: Array = t["lean"]
	var cx2: int = tx + int(lean[0])
	var cz2: int = tz + int(lean[1])
	var logs: Array[Vector3i] = []
	var leaves: Array[Vector3i] = []
	if shape == "cactus":
		for y in range(base + 1, base + th + 1):
			logs.append(Vector3i(tx, y, tz))
		return {"logs": logs, "leaves": leaves}
	for y in range(base + 1, base + th + 1):
		var lx: int = int(lean[0]) if y >= base + th - 1 else 0
		var lz: int = int(lean[1]) if y >= base + th - 1 else 0
		logs.append(Vector3i(tx + lx, y, tz + lz))
	if shape == "cone":
		leaves.append(Vector3i(tx, base + th + 1, tz))
		_ring(leaves, tx, base + th, tz, 1, "all", 0, [])
		var step := 0
		var yy: int = base + th - 1
		while yy >= base + 2:
			if step % 2 == 0:
				_ring(leaves, tx, yy, tz, 2, "none", 0, [])
			else:
				_ring(leaves, tx, yy, tz, 1, "all", 0, [])
			step += 1
			yy -= 1
	elif shape == "flat":
		_ring(leaves, cx2, base + th - 1, cz2, 2, "rng", 0, t["corners"])
		_ring(leaves, cx2, base + th, cz2, 1, "all", 0, [])
		_ring(leaves, cx2, base + th + 1, cz2, 1, "none", 0, [])
	elif shape == "big":
		_ring(leaves, tx, base + th - 3, tz, 2, "rng", 0, t["corners"])
		_ring(leaves, tx, base + th - 2, tz, 2, "rng", 4, t["corners"])
		_ring(leaves, tx, base + th - 1, tz, 1, "all", 0, [])
		_ring(leaves, tx, base + th, tz, 1, "none", 0, [])
		leaves.append(Vector3i(tx, base + th + 1, tz))
	else:
		_ring(leaves, tx, base + th - 2, tz, 2, "rng", 0, t["corners"])
		_ring(leaves, tx, base + th - 1, tz, 2, "rng", 4, t["corners"])
		_ring(leaves, tx, base + th, tz, 1, "all", 0, [])
		_ring(leaves, tx, base + th + 1, tz, 1, "none", 0, [])
	return {"logs": logs, "leaves": leaves}

func _overworld_on() -> bool:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return false
	return String(cb.call(&"worldgen_profile", "plains")) == "overworld"

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var state := {}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	if not state.has("init"):
		if not _overworld_on():
			return false
		state["init"] = true
		state["k"] = 0
		state["log_cache"] = {}
		state["leaf_cache"] = {}
	var k: int = int(state["k"])
	if k >= 9:
		return false
	var dcx: int = k / 3 - 1
	var dcz: int = k % 3 - 1
	var nc := chunk_pos + Vector2i(dcx, dcz)
	var log_cache: Dictionary = state["log_cache"]
	var leaf_cache: Dictionary = state["leaf_cache"]
	for t in tree_positions_for(world.seed, nc.x, nc.y):
		_place(chunk_pos, world, nc, t, log_cache, leaf_cache)
	state["k"] = k + 1
	return k + 1 < 9

func _place(chunk_pos: Vector2i, world: McWorld, nc: Vector2i, t: Dictionary,
		log_cache: Dictionary, leaf_cache: Dictionary) -> void:
	var spec: Dictionary = _SPECIES[t.kind]
	var tx: int = (nc.x << 4) + int(t.lx)
	var tz: int = (nc.y << 4) + int(t.lz)
	var got: StringName = world.get_biome(Vector3i(tx, int(t.base), tz))
	if got != &"" and got != _Biomes.biome_at(world.seed, tx, tz):
		return
	var log_id := StringName(String(spec["log"]))
	if not Mc.blocks.has(log_id):
		return
	if not log_cache.has(t.kind):
		log_cache[t.kind] = Mc.blocks.state(log_id)
	var log_st: McBlockState = log_cache[t.kind]
	var cells := tree_cells(t, nc)
	var logs_arr: Array = cells["logs"]
	for i in range(logs_arr.size()):
		var pos: Vector3i = logs_arr[i]
		if world.chunk_of(pos) != chunk_pos:
			continue
		if t.kind == "pale_oak" and i == 1 and Mc.blocks.has(&"minecraft:creaking_heart") \
				and absi(hash([world.seed, pos.x, pos.z])) % 4 == 0:
			world.edit(pos, Mc.blocks.state(&"minecraft:creaking_heart"), &"generation")
		else:
			world.edit(pos, log_st, &"generation")
	var leaf_id := StringName(String(spec["leaf"]))
	if leaf_id == &"" or not Mc.blocks.has(leaf_id):
		return
	if not leaf_cache.has(t.kind):
		leaf_cache[t.kind] = Mc.blocks.state(leaf_id)
	var leaf_st: McBlockState = leaf_cache[t.kind]
	for pos: Vector3i in cells["leaves"]:
		if world.chunk_of(pos) != chunk_pos:
			continue
		if world.get_block(pos).is_air():
			world.edit(pos, leaf_st, &"generation")
	if (t.kind == "oak" or t.kind == "birch") and Mc.blocks.has(&"minecraft:bee_nest") \
			and absi(hash([world.seed, tx, tz, &"nest"])) % 20 == 0:
		var npos := Vector3i(tx + 1, int(t.base) + int(t.th) - 2, tz)
		if world.chunk_of(npos) == chunk_pos and world.get_block(npos).is_air():
			world.edit(npos, Mc.blocks.state(&"minecraft:bee_nest"), &"generation")
	if t.kind == "jungle" and Mc.blocks.has(&"minecraft:bamboo"):
		var bam := Mc.blocks.state(&"minecraft:bamboo")
		for off: Vector2i in [Vector2i(2, 0), Vector2i(-2, 1)]:
			var bx := tx + off.x
			var bz := tz + off.y
			var bpos := Vector3i(bx, int(t.base) + 1, bz)
			if world.chunk_of(bpos) != chunk_pos:
				continue
			if not world.get_block(Vector3i(bx, int(t.base), bz)).is_air():
				var bh := 4 + absi(hash([world.seed, bx, bz, &"bam"])) % 6
				for by in range(bh):
					var cp := Vector3i(bx, int(t.base) + 1 + by, bz)
					if world.get_block(cp).is_air():
						world.edit(cp, bam, &"generation")
