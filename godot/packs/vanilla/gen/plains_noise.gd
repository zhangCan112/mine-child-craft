extends RefCounted

const SEA_LEVEL: int = 63
const BASE_H: int = 66
const AMP: int = 12
const H_MIN: int = 56
const H_MAX: int = 80
const FREQ: float = 0.012
const OCTAVES: int = 3
const GAIN: float = 0.5
const LACUNARITY: float = 2.0

static var _noises: Dictionary = {}

static func _noise_for(p_seed: int) -> FastNoiseLite:
	if _noises.has(p_seed):
		return _noises[p_seed]
	var n := FastNoiseLite.new()
	n.seed = p_seed
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = FREQ
	n.fractal_octaves = OCTAVES
	n.fractal_gain = GAIN
	n.fractal_lacunarity = LACUNARITY
	_noises[p_seed] = n
	return n

static func height_at(p_seed: int, wx: int, wz: int) -> int:
	var nv: float = _noise_for(p_seed).get_noise_2d(wx, wz)
	return clampi(BASE_H + roundi(nv * AMP), H_MIN, H_MAX)
