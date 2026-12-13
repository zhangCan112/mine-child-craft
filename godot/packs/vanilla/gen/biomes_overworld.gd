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
const _MUSHROOM_FIELDS := &"minecraft:mushroom_fields"
const _PALE_GARDEN := &"minecraft:pale_garden"

const _TOP_DEFAULT: StringName = &"minecraft:grass_block"
const _FILLER_DEFAULT: StringName = &"minecraft:dirt"
const _SURFACE: Dictionary = {
	_OCEAN: [&"minecraft:sand", &"minecraft:sand"],
	_RIVER_ID: [&"minecraft:sand", &"minecraft:sand"],
	_BEACH: [&"minecraft:sand", &"minecraft:sand"],
	_DESERT: [&"minecraft:sand", &"minecraft:red_sand"],
	_TAIGA: [&"minecraft:podzol", &"minecraft:dirt"],
	_SNOWY_PLAINS: [&"minecraft:snow_block", &"minecraft:dirt"],
	_MUSHROOM_FIELDS: [&"minecraft:mycelium", &"minecraft:dirt"],
}

static var _noises: Dictionary = {}
static var _seed_pack_seed: int = -999999999
static var _seed_pack: Array = []
static var _height_cache_seed: int = -999999999
static var _height_cache: Dictionary = {}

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

static func _pack_for(p_seed: int) -> Array:
	if _seed_pack_seed == p_seed and _seed_pack.size() == 5:
		return _seed_pack
	_seed_pack_seed = p_seed
	_seed_pack = [
		_noise_for(p_seed, _FREQ_CONT, 4),
		_noise_for(p_seed, _FREQ_DETAIL, 2),
		_noise_for(p_seed, _FREQ_RIVER, 1),
		_noise_for(p_seed, _FREQ_TEMP, 2),
		_noise_for(p_seed, _FREQ_HUMID, 2),
	]
	return _seed_pack

static func _height_with(n_cont: FastNoiseLite, n_det: FastNoiseLite, n_riv: FastNoiseLite,
		wx: int, wz: int) -> int:
	var h: float = float(_H_BASE) \
		+ n_cont.get_noise_2d(wx, wz) * _H_AMP_CONT \
		+ n_det.get_noise_2d(wx, wz) * _H_AMP_DETAIL
	var r := absf(n_riv.get_noise_2d(wx, wz))
	if r < _RIVER_W and h > float(_RIVER_BED):
		var t := 1.0 - r / _RIVER_W
		h = lerpf(h, float(_RIVER_BED), minf(t * 1.6, 1.0))
	return clampi(roundi(h), _H_MIN, _H_MAX)

static func height_at(p_seed: int, wx: int, wz: int) -> int:
	var pk := _pack_for(p_seed)
	return _height_with(pk[0], pk[1], pk[2], wx, wz)

static func chunk_heights(p_seed: int, c: Vector2i) -> PackedInt32Array:
	if _height_cache_seed != p_seed:
		_height_cache_seed = p_seed
		_height_cache.clear()
	elif _height_cache.has(c):
		return _height_cache[c]
	if _height_cache.size() > 64:
		_height_cache.clear()
	var pk := _pack_for(p_seed)
	var n_cont: FastNoiseLite = pk[0]
	var n_det: FastNoiseLite = pk[1]
	var n_riv: FastNoiseLite = pk[2]
	var hs := PackedInt32Array()
	hs.resize(256)
	var ox: int = c.x << 4
	var oz: int = c.y << 4
	for lx in range(16):
		var wx: int = ox + lx
		var row: int = lx << 4
		for lz in range(16):
			hs[row + lz] = _height_with(n_cont, n_det, n_riv, wx, oz + lz)
	_height_cache[c] = hs
	return hs

static func _biome_with(pk: Array, qx: int, qz: int) -> StringName:
	var n_cont: FastNoiseLite = pk[0]
	var n_det: FastNoiseLite = pk[1]
	var n_riv: FastNoiseLite = pk[2]
	var n_tmp: FastNoiseLite = pk[3]
	var n_hum: FastNoiseLite = pk[4]
	var h := _height_with(n_cont, n_det, n_riv, qx, qz)
	var r := absf(n_riv.get_noise_2d(qx, qz))
	var t: float = clampf(n_tmp.get_noise_2d(qx, qz) * 0.5 + 0.5, 0.0, 1.0)
	var m: float = clampf(n_hum.get_noise_2d(qx, qz) * 0.5 + 0.5, 0.0, 1.0)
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
	if t >= 0.56 and m >= 0.78:
		return _MUSHROOM_FIELDS
	if t < 0.52 and m >= 0.72:
		return _PALE_GARDEN
	if h <= _SEA_LEVEL + 3 and m > 0.6:
		return _SWAMP
	if m < 0.36:
		return _PLAINS
	if m < 0.62:
		return _FOREST
	return _BIRCH_FOREST

static func biome_at(p_seed: int, wx: int, wz: int) -> StringName:
	return _biome_with(_pack_for(p_seed), wx & ~3, wz & ~3)

static func _surface_pair(b: StringName) -> Array:
	var pair: Array = _SURFACE.get(b, [_TOP_DEFAULT, _FILLER_DEFAULT])
	if Mc.blocks != null and not Mc.blocks.has(pair[0] as StringName):
		return [_TOP_DEFAULT, _FILLER_DEFAULT]
	return pair

func _overworld_on() -> bool:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return false
	return String(cb.call(&"worldgen_profile", "plains")) == "overworld"

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var state := {}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	if not state.has("init"):
		if not _overworld_on():
			return false
		var ox: int = chunk_pos.x << 4
		var oz: int = chunk_pos.y << 4
		var pk := _pack_for(world.seed)
		var qb: Array[StringName] = []
		var q_top: Array[McBlockState] = []
		var q_fill: Array[McBlockState] = []
		qb.resize(16)
		q_top.resize(16)
		q_fill.resize(16)
		var st_cache: Dictionary = {}
		for bx in range(_QUART):
			var qx: int = ox + (bx << 2)
			for bz in range(_QUART):
				var b: StringName = _biome_with(pk, qx, oz + (bz << 2))
				var qi: int = (bx << 2) + bz
				qb[qi] = b
				var pair := _surface_pair(b)
				var tid: StringName = pair[0]
				var fid: StringName = pair[1]
				if not st_cache.has(tid):
					st_cache[tid] = Mc.blocks.state(tid)
				if not st_cache.has(fid):
					st_cache[fid] = Mc.blocks.state(fid)
				q_top[qi] = st_cache[tid]
				q_fill[qi] = st_cache[fid]
		var bedrock := Mc.blocks.state(&"minecraft:bedrock")
		var deepslate := Mc.blocks.state(&"minecraft:deepslate")
		var stone := Mc.blocks.state(&"minecraft:stone")
		var water := Mc.blocks.state(&"minecraft:water")
		world.fill(Vector3i(ox, -64, oz), Vector3i(16, 1, 16), bedrock)
		world.fill(Vector3i(ox, -60, oz), Vector3i(16, 60, 16), deepslate)
		var hs := chunk_heights(world.seed, chunk_pos)
		var min_h: int = _H_MAX
		for i in range(256):
			if hs[i] < min_h:
				min_h = hs[i]
		var bulk_stone: int = maxi(min_h - 3, 0)
		if bulk_stone > 0:
			world.fill(Vector3i(ox, 0, oz), Vector3i(16, bulk_stone, 16), stone)
		state["init"] = true
		state["row"] = 0
		state["qb"] = qb
		state["q_top"] = q_top
		state["q_fill"] = q_fill
		state["hs"] = hs
		state["bulk_stone"] = bulk_stone
		state["bedrock"] = bedrock
		state["stone"] = stone
		state["water"] = water
		return true
	var lx0: int = int(state["row"])
	var ox2: int = chunk_pos.x << 4
	var oz2: int = chunk_pos.y << 4
	if lx0 < 16:
		var lx1: int = mini(lx0 + 4, 16)
		var hs: PackedInt32Array = state["hs"]
		var bulk_stone: int = int(state["bulk_stone"])
		var q_top: Array = state["q_top"]
		var q_fill: Array = state["q_fill"]
		var bedrock: McBlockState = state["bedrock"]
		var stone: McBlockState = state["stone"]
		var water: McBlockState = state["water"]
		var grad_p: Array[float] = [0.75, 0.5, 0.25]
		for lx in range(lx0, lx1):
			var wx: int = ox2 + lx
			var h_row: int = lx << 4
			var bx_off: int = (lx >> 2) << 2
			for lz in range(16):
				var wz: int = oz2 + lz
				var h: int = hs[h_row + lz]
				var qi: int = bx_off + (lz >> 2)
				for k in range(3):
					if rng.randf() < grad_p[k]:
						world.edit(Vector3i(wx, -63 + k, wz), bedrock, &"generation")
				if h - 3 > bulk_stone:
					world.fill(Vector3i(wx, bulk_stone, wz), Vector3i(1, h - 3 - bulk_stone, 1), stone)
				world.fill(Vector3i(wx, h - 3, wz), Vector3i(1, 3, 1), q_fill[qi])
				world.edit(Vector3i(wx, h, wz), q_top[qi], &"generation")
				if h < _SEA_LEVEL:
					world.fill(Vector3i(wx, h + 1, wz), Vector3i(1, _SEA_LEVEL - h, 1), water)
		state["row"] = lx1
		return true
	var qb2: Array = state["qb"]
	for bx in range(_QUART):
		var qx2: int = ox2 + (bx << 2)
		for bz in range(_QUART):
			var b2: StringName = qb2[(bx << 2) + bz]
			var qz2: int = oz2 + (bz << 2)
			for sy in range(_SECTIONS):
				var y_base: int = -64 + (sy << 4)
				for by in range(_QUART):
					world.set_biome(Vector3i(qx2, y_base + (by << 2), qz2), b2)
	return false
