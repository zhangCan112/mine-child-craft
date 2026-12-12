extends McGenerator

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _AirState := preload("res://mc_engine/public/mc_block_state.gd")

const _CFG_DEFAULT: Dictionary = {
	"min_y": -54, "max_y": 56, "lava_y": -54,
	"cheese_freq": 0.04, "cheese_thresh": 0.42,
	"spaghetti_freq": 0.055, "spaghetti_band": 0.075,
}

static var _noises: Dictionary = {}

func _init() -> void:
	stage = &"carve"
	priority = 10

static func _noise_for(p_seed: int, freq: float, salt: int) -> FastNoiseLite:
	var key: int = hash([p_seed, freq, salt])
	if _noises.has(key):
		return _noises[key]
	var n := FastNoiseLite.new()
	n.seed = hash([p_seed, freq, salt])
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = freq
	n.fractal_octaves = 1
	_noises[key] = n
	return n

func _rule(name: StringName, default: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return default
	return cb.call(name, default)

func _overworld_on() -> bool:
	return String(_rule(&"worldgen_profile", "plains")) == "overworld"

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	if not _overworld_on():
		return
	var cfg: Dictionary = _CFG_DEFAULT.duplicate()
	var cfg_v: Variant = _rule(&"cave_config", {})
	if cfg_v is Dictionary:
		for k in cfg:
			if (cfg_v as Dictionary).has(k):
				cfg[k] = (cfg_v as Dictionary)[k]
	var min_y: int = int(cfg["min_y"])
	var max_y: int = int(cfg["max_y"])
	var lava_y: int = int(cfg["lava_y"])
	var cheese := _noise_for(world.seed, float(cfg["cheese_freq"]), 1)
	var spa_a := _noise_for(world.seed, float(cfg["spaghetti_freq"]), 2)
	var spa_b := _noise_for(world.seed, float(cfg["spaghetti_freq"]), 3)
	var cheese_thresh: float = float(cfg["cheese_thresh"])
	var band: float = float(cfg["spaghetti_band"])
	var air: McBlockState = _AirState.new()
	var lava := Mc.blocks.state(&"minecraft:lava")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var surface: int = _Biomes.height_at(world.seed, wx, wz)
			var y_hi: int = mini(surface - 4, max_y)
			for y in range(min_y, y_hi + 1):
				var carved := cheese.get_noise_3d(wx, y, wz) > cheese_thresh \
					or (absf(spa_a.get_noise_3d(wx, y, wz)) < band \
					and absf(spa_b.get_noise_3d(wx, y, wz)) < band)
				if not carved:
					continue
				var block: McBlockState = lava if y <= lava_y else air
				world.edit(Vector3i(wx, y, wz), block, &"generation")
