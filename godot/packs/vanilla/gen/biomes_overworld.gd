extends McGenerator

const _SEA_LEVEL: int = 63
const _H_BASE: int = 64
const _H_AMP_CONT: float = 26.0
const _H_AMP_DETAIL: float = 5.0
const _H_MIN: int = 32
const _H_MAX: int = 100
const _FREQ_CONT: float = 0.0016
const _FREQ_DETAIL: float = 0.02
const _FREQ_TEMP: float = 0.0026
const _FREQ_HUMID: float = 0.003
const _FREQ_RIVER: float = 0.004
const _RIVER_W: float = 0.045
const _RIVER_BED: int = 60
const _SECTIONS: int = 24
const _QUART: int = 4

const _OCEAN := &"minecraft:ocean"
const _RIVER_ID := &"minecraft:river"
const _BEACH := &"minecraft:beach"
const _DESERT := &"minecraft:desert"
const _SAVANNA := &"minecraft:savanna"
const _JUNGLE := &"minecraft:jungle"
const _PLAINS := &"minecraft:plains"
const _FOREST := &"minecraft:forest"
const _BIRCH_FOREST := &"minecraft:birch_forest"
const _SWAMP := &"minecraft:swamp"
const _TAIGA := &"minecraft:taiga"
const _SNOWY_PLAINS := &"minecraft:snowy_plains"

const _TOP_DEFAULT: StringName = &"minecraft:grass_block"
const _FILLER_DEFAULT: StringName = &"minecraft:dirt"
const _SURFACE: Dictionary = {
	_OCEAN: [&"minecraft:sand", &"minecraft:sand"],
	_RIVER_ID: [&"minecraft:sand", &"minecraft:sand"],
	_BEACH: [&"minecraft:sand", &"minecraft:sand"],
	_DESERT: [&"minecraft:sand", &"minecraft:red_sand"],
	_TAIGA: [&"minecraft:podzol", &"minecraft:dirt"],
	_SNOWY_PLAINS: [&"minecraft:snow_block", &"minecraft:dirt"],
}

static var _noises: Dictionary = {}

func _init() -> void:
	stage = &"terrain"
	priority = 5

static func _noise_for(p_seed: int, freq: float, octaves: int) -> FastNoiseLite:
	var key: int = hash([p_seed, freq, octaves])
	if _noises.has(key):
		return _noises[key]
	var n := FastNoiseLite.new()
	n.seed = hash([p_seed, freq])
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = freq
	n.fractal_octaves = octaves
	n.fractal_gain = 0.5
	n.fractal_lacunarity = 2.0
	_noises[key] = n
	return n

static func _sample(p_seed: int, freq: float, octaves: int, wx: int, wz: int) -> float:
	return _noise_for(p_seed, freq, octaves).get_noise_2d(wx, wz)

static func height_at(p_seed: int, wx: int, wz: int) -> int:
	var h: float = float(_H_BASE) \
		+ _sample(p_seed, _FREQ_CONT, 4, wx, wz) * _H_AMP_CONT \
		+ _sample(p_seed, _FREQ_DETAIL, 2, wx, wz) * _H_AMP_DETAIL
	var r := absf(_sample(p_seed, _FREQ_RIVER, 1, wx, wz))
	if r < _RIVER_W and h > float(_RIVER_BED):
		var t := 1.0 - r / _RIVER_W
		h = lerpf(h, float(_RIVER_BED), minf(t * 1.6, 1.0))
	return clampi(roundi(h), _H_MIN, _H_MAX)

static func biome_at(p_seed: int, wx: int, wz: int) -> StringName:
	var qx: int = wx & ~3
	var qz: int = wz & ~3
	var h := height_at(p_seed, qx, qz)
	var r := absf(_sample(p_seed, _FREQ_RIVER, 1, qx, qz))
	var t: float = clampf(_sample(p_seed, _FREQ_TEMP, 2, qx, qz) * 0.5 + 0.5, 0.0, 1.0)
	var m: float = clampf(_sample(p_seed, _FREQ_HUMID, 2, qx, qz) * 0.5 + 0.5, 0.0, 1.0)
	if h <= _SEA_LEVEL - 4:
		return _OCEAN
	if r < _RIVER_W:
		return _RIVER_ID
	if h <= _SEA_LEVEL + 1:
		return _BEACH
	if t < 0.38:
		return _TAIGA if m > 0.5 else _SNOWY_PLAINS
	if t >= 0.62:
		if m < 0.34:
			return _DESERT
		if m < 0.58:
			return _SAVANNA
		return _JUNGLE
	if h <= _SEA_LEVEL + 3 and m > 0.6:
		return _SWAMP
	if m < 0.36:
		return _PLAINS
	if m < 0.62:
		return _FOREST
	return _BIRCH_FOREST

static func _surface_pair(b: StringName) -> Array:
	return _SURFACE.get(b, [_TOP_DEFAULT, _FILLER_DEFAULT])

func _overworld_on() -> bool:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return false
	return String(cb.call(&"worldgen_profile", "plains")) == "overworld"

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	if not _overworld_on():
		return
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	var deepslate := Mc.blocks.state(&"minecraft:deepslate")
	var stone := Mc.blocks.state(&"minecraft:stone")
	var water := Mc.blocks.state(&"minecraft:water")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var grad_p: Array[float] = [0.75, 0.5, 0.25]
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var h := height_at(world.seed, wx, wz)
			var pair := _surface_pair(biome_at(world.seed, wx, wz))
			var top: StringName = pair[0]
			var filler: StringName = pair[1]
			world.fill(Vector3i(wx, -64, wz), Vector3i(1, 1, 1), bedrock)
			for k in range(3):
				if rng.randf() < grad_p[k]:
					world.edit(Vector3i(wx, -63 + k, wz), bedrock, &"generation")
			world.fill(Vector3i(wx, -60, wz), Vector3i(1, 60, 1), deepslate)
			world.fill(Vector3i(wx, 0, wz), Vector3i(1, maxi(h - 3, 0), 1), stone)
			world.fill(Vector3i(wx, h - 3, wz), Vector3i(1, 3, 1), Mc.blocks.state(filler))
			world.edit(Vector3i(wx, h, wz), Mc.blocks.state(top), &"generation")
			if h < _SEA_LEVEL:
				world.fill(Vector3i(wx, h + 1, wz), Vector3i(1, _SEA_LEVEL - h, 1), water)
	for bx in range(_QUART):
		for bz in range(_QUART):
			var b := biome_at(world.seed, ox + (bx << 2), oz + (bz << 2))
			for sy in range(_SECTIONS):
				for by in range(_QUART):
					var y: int = -64 + (sy << 4) + (by << 2)
					world.set_biome(Vector3i(ox + (bx << 2), y, oz + (bz << 2)), b)
