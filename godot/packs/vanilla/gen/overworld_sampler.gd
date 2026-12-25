extends RefCounted

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _CACHE_MAX: int = 64

var _pk: Array = []
var _hc: Dictionary = {}

func _init(p_seed: int) -> void:
	_pk = [
		_mk(p_seed, _Biomes._FREQ_CONT, 4),
		_mk(p_seed, _Biomes._FREQ_DETAIL, 2),
		_mk(p_seed, _Biomes._FREQ_RIVER, 1),
		_mk(p_seed, _Biomes._FREQ_TEMP, 2),
		_mk(p_seed, _Biomes._FREQ_HUMID, 2),
	]

static func _mk(p_seed: int, freq: float, octaves: int) -> FastNoiseLite:
	var n := FastNoiseLite.new()
	n.seed = hash([p_seed, freq])
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = freq
	n.fractal_octaves = octaves
	n.fractal_gain = 0.5
	n.fractal_lacunarity = 2.0
	return n

func height_at(wx: int, wz: int) -> int:
	var c := Vector2i(wx >> 4, wz >> 4)
	var hs_v: Variant = _hc.get(c)
	if hs_v == null:
		if _hc.size() >= _CACHE_MAX:
			_hc.clear()
		var hs := PackedInt32Array()
		hs.resize(256)
		var ox: int = c.x << 4
		var oz: int = c.y << 4
		var n0: FastNoiseLite = _pk[0]
		var n1: FastNoiseLite = _pk[1]
		var n2: FastNoiseLite = _pk[2]
		for lx in range(16):
			var wx2: int = ox + lx
			var row: int = lx << 4
			for lz in range(16):
				hs[row + lz] = _Biomes._height_with(n0, n1, n2, wx2, oz + lz)
		_hc[c] = hs
		hs_v = hs
	return int((hs_v as PackedInt32Array)[((wx & 15) << 4) + (wz & 15)])

func biome_at(wx: int, wz: int) -> StringName:
	return _Biomes._biome_with(_pk, wx & ~3, wz & ~3)

static func bound_height(wx: int, wz: int, sampler: RefCounted) -> int:
	return sampler.height_at(wx, wz)

static func bound_biome(wx: int, wz: int, sampler: RefCounted) -> StringName:
	return sampler.biome_at(wx, wz)
