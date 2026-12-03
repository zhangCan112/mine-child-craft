## plains_noise.gd — pack
## 职责：VanillaPack 平原噪声高度图纯函数（T3：海平面等地形参数全在本文件，引擎零字面量）
## interface: height_at(seed, wx, wz) -> int / SEA_LEVEL
## 依赖: Godot 原生 FastNoiseLite（按 seed 缓存实例）
## 可测性: tests/unit/test_terrain_plains.gd 经生成器间接验证
## 禁止事项: 只许世界坐标 get_noise_2d 采样，禁 get_image_2d；噪声实例按 seed 缓存
extends RefCounted

# 地形参数（VanillaPack 数据，非引擎值）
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


# 纯函数：h = 66 + round(n × 12)，钳 [56, 80]
static func height_at(p_seed: int, wx: int, wz: int) -> int:
	var nv: float = _noise_for(p_seed).get_noise_2d(wx, wz)
	return clampi(BASE_H + roundi(nv * AMP), H_MIN, H_MAX)
