extends McGenerator

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")

const _SCRIPT_KEY: String = "res://packs/vanilla/gen/flora_surface.gd"

const _SEA_LEVEL: int = 63
const _PATCH_FREQ: float = 0.045
const _FLOWER_PATCH_MIN: float = 0.2
const _PATCH_GAIN: float = 4.0
const _SLICES: int = 4

const _GRASS := &"minecraft:short_grass"
const _DEAD := &"minecraft:dead_bush"

const _SOIL: Array[StringName] = [&"minecraft:grass_block", &"minecraft:dirt", &"minecraft:podzol"]
const _SAND: Array[StringName] = [&"minecraft:sand", &"minecraft:red_sand"]
const _DEAD_GROUND: Array[StringName] = [&"minecraft:sand", &"minecraft:red_sand", &"minecraft:dirt",
	&"minecraft:podzol", &"minecraft:grass_block"]

const _FLORA: Dictionary = {
	&"minecraft:plains": {
		"grass": 0.08, "flower": 0.08, "dead": 0.0,
		"flowers": [[&"minecraft:dandelion", 30], [&"minecraft:poppy", 30],
			[&"minecraft:oxeye_daisy", 16], [&"minecraft:cornflower", 14], [&"minecraft:allium", 10]],
	},
	&"minecraft:forest": {
		"grass": 0.12, "flower": 0.06, "dead": 0.0,
		"flowers": [[&"minecraft:poppy", 30], [&"minecraft:dandelion", 30],
			[&"minecraft:lily_of_the_valley", 20], [&"minecraft:allium", 20]],
	},
	&"minecraft:birch_forest": {
		"grass": 0.12, "flower": 0.07, "dead": 0.0,
		"flowers": [[&"minecraft:poppy", 34], [&"minecraft:dandelion", 34],
			[&"minecraft:lily_of_the_valley", 16], [&"minecraft:allium", 16]],
	},
	&"minecraft:taiga": {"grass": 0.07, "flower": 0.0, "dead": 0.0, "flowers": []},
	&"minecraft:snowy_plains": {"grass": 0.0, "flower": 0.0, "dead": 0.0, "flowers": []},
	&"minecraft:savanna": {"grass": 0.10, "flower": 0.0, "dead": 0.006, "flowers": []},
	&"minecraft:jungle": {
		"grass": 0.24, "flower": 0.02, "dead": 0.0,
		"flowers": [[&"minecraft:dandelion", 100]],
	},
	&"minecraft:swamp": {
		"grass": 0.10, "flower": 0.05, "dead": 0.0,
		"flowers": [[&"minecraft:blue_orchid", 100]],
	},
	&"minecraft:desert": {"grass": 0.0, "flower": 0.0, "dead": 0.012, "flowers": []},
	&"minecraft:pale_garden": {"grass": 0.05, "flower": 0.0, "dead": 0.0, "flowers": []},
	&"minecraft:mushroom_fields": {"grass": 0.0, "flower": 0.0, "dead": 0.0, "flowers": []},
}

static var _noise_seed: int = -999999999
static var _noise: FastNoiseLite = null

func _init() -> void:
	stage = &"decorate"
	priority = 30

static func table_for(biome: StringName) -> Dictionary:
	return _FLORA.get(biome, {})

static func _patch(p_seed: int) -> FastNoiseLite:
	if _noise_seed == p_seed and _noise != null:
		return _noise
	_noise_seed = p_seed
	_noise = FastNoiseLite.new()
	_noise.seed = hash([p_seed, _SCRIPT_KEY])
	_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	_noise.frequency = _PATCH_FREQ
	_noise.fractal_octaves = 2
	return _noise

static func _is_soil(id: StringName) -> bool:
	for s: StringName in _SOIL:
		if s == id:
			return true
	return false

static func _is_sand(id: StringName) -> bool:
	for s: StringName in _SAND:
		if s == id:
			return true
	return false

static func _is_dead_ground(id: StringName) -> bool:
	for s: StringName in _DEAD_GROUND:
		if s == id:
			return true
	return false

static func _pick_flower(flowers: Array, r: float) -> StringName:
	var total := 0
	for f: Array in flowers:
		total += int(f[1])
	if total <= 0:
		return &""
	var pick := r * float(total)
	for f: Array in flowers:
		pick -= float(f[1])
		if pick < 0.0:
			return f[0]
	return flowers[flowers.size() - 1][0]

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
		var rng := RandomNumberGenerator.new()
		rng.seed = hash([world.seed, chunk_pos.x, chunk_pos.y, _SCRIPT_KEY])
		state["init"] = true
		state["row"] = 0
		state["rng"] = rng
		state["heights"] = _Biomes.chunk_heights(world.seed, chunk_pos)
	var row: int = int(state["row"])
	if row >= 16:
		return false
	var rng2: RandomNumberGenerator = state["rng"]
	var hs: PackedInt32Array = state["heights"]
	var noise := _patch(world.seed)
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(row, mini(row + _SLICES, 16)):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var h: int = hs[(lx << 4) + lz]
			if h <= _SEA_LEVEL:
				continue
			var biome: StringName = world.get_biome(Vector3i(wx, h, wz))
			if biome == &"":
				continue
			var t: Dictionary = _FLORA.get(biome, {})
			if t.is_empty():
				continue
			var r: float = rng2.randf()
			var dead := float(t["dead"])
			var grass := float(t["grass"])
			var flower := float(t["flower"])
			if dead <= 0.0 and grass <= 0.0 and flower <= 0.0:
				continue
			var ground: StringName = world.get_block(Vector3i(wx, h, wz)).def_id
			var at := Vector3i(wx, h + 1, wz)
			if not world.get_block(at).is_air():
				continue
			var id: StringName = &""
			if r < dead and _is_dead_ground(ground):
				id = _DEAD
			elif _is_soil(ground):
				var patch: float = noise.get_noise_2d(float(wx), float(wz))
				var gp: float = grass * clampf(1.0 + patch, 0.0, 2.0)
				if r >= dead and r < dead + gp:
					id = _GRASS
				elif flower > 0.0 and patch > _FLOWER_PATCH_MIN:
					var fp: float = flower * minf((patch - _FLOWER_PATCH_MIN) * _PATCH_GAIN, 1.0)
					if r >= dead + gp and r < dead + gp + fp:
						id = _pick_flower(t["flowers"], rng2.randf())
			if id != &"" and Mc.blocks.has(id):
				world.edit(at, Mc.blocks.state(id), &"generation")
	state["row"] = row + _SLICES
	return row + _SLICES < 16
