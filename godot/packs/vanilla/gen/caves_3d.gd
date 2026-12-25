extends McGenerator

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _AirState := preload("res://mc_engine/public/mc_block_state.gd")

const _CFG_DEFAULT: Dictionary = {
	"min_y": -54, "max_y": 56, "lava_y": -54,
	"cheese_freq": 0.04, "cheese_thresh": 0.42,
	"spaghetti_freq": 0.055, "spaghetti_band": 0.075,
}
const _SLICE_Y := 8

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
	var state := {}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	if not state.has("init"):
		if not _overworld_on():
			return false
		var cfg: Dictionary = _CFG_DEFAULT.duplicate()
		var cfg_v: Variant = _rule(&"cave_config", {})
		if cfg_v is Dictionary:
			for k in cfg:
				if (cfg_v as Dictionary).has(k):
					cfg[k] = (cfg_v as Dictionary)[k]
		var min_y: int = int(cfg["min_y"])
		var max_y: int = int(cfg["max_y"])
		var hs := _Biomes.chunk_heights(world.seed, chunk_pos)
		var y_cap: int = min_y - 1
		var y_his := PackedInt32Array()
		y_his.resize(256)
		for i in range(256):
			var yh: int = mini(hs[i] - 4, max_y)
			y_his[i] = yh
			if yh > y_cap:
				y_cap = yh
		if y_cap < min_y:
			return false
		state["init"] = true
		state["min_y"] = min_y
		state["y_cap"] = y_cap
		state["y_cur"] = min_y
		state["lava_y"] = int(cfg["lava_y"])
		state["cheese"] = _noise_for(world.seed, float(cfg["cheese_freq"]), 1)
		state["spa_a"] = _noise_for(world.seed, float(cfg["spaghetti_freq"]), 2)
		state["spa_b"] = _noise_for(world.seed, float(cfg["spaghetti_freq"]), 3)
		state["ct"] = float(cfg["cheese_thresh"])
		state["band"] = float(cfg["spaghetti_band"])
		state["air"] = _AirState.new()
		state["lava"] = Mc.blocks.state(&"minecraft:lava")
		state["y_his"] = y_his
	var y_start: int = int(state["y_cur"])
	var y_cap: int = int(state["y_cap"])
	if y_start > y_cap:
		return false
	var y_end: int = mini(y_start + _SLICE_Y - 1, y_cap)
	_carve_band(chunk_pos, world, state, y_start, y_end)
	state["y_cur"] = y_end + 1
	return y_end < y_cap

static func _carve_band(chunk_pos: Vector2i, world: McWorld, state: Dictionary,
		y0: int, y1: int) -> void:
	var cheese: FastNoiseLite = state["cheese"]
	var spa_a: FastNoiseLite = state["spa_a"]
	var spa_b: FastNoiseLite = state["spa_b"]
	var ct: float = float(state["ct"])
	var band: float = float(state["band"])
	var lava_y: int = int(state["lava_y"])
	var air: McBlockState = state["air"]
	var lava: McBlockState = state["lava"]
	var y_his: PackedInt32Array = state["y_his"]
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var span_y: int = y1 - y0 + 1
	var cy_n: int = (span_y + 3) >> 2
	var ny: int = cy_n + 1
	var tot: int = 25 * ny
	var gc := PackedFloat32Array()
	var ga := PackedFloat32Array()
	var gb := PackedFloat32Array()
	gc.resize(tot)
	ga.resize(tot)
	gb.resize(tot)
	for gy in range(ny):
		var wy: int = y0 + (gy << 2)
		var yo: int = gy * 25
		for gz in range(5):
			var wz: int = oz + (gz << 2)
			var ro: int = yo + gz * 5
			for gx in range(5):
				var wx: int = ox + (gx << 2)
				var i: int = ro + gx
				gc[i] = cheese.get_noise_3d(wx, wy, wz)
				ga[i] = spa_a.get_noise_3d(wx, wy, wz)
				gb[i] = spa_b.get_noise_3d(wx, wy, wz)
	for cy in range(cy_n):
		var by0: int = y0 + (cy << 2)
		var by1: int = mini(by0 + 3, y1)
		var yo0: int = cy * 25
		var yo1: int = yo0 + 25
		for cz in range(4):
			var bz0: int = cz << 2
			var z0: int = cz * 5
			var z1: int = z0 + 5
			for cx in range(4):
				var bx0: int = cx << 2
				var p000: int = yo0 + z0 + cx
				var p100: int = p000 + 1
				var p010: int = yo0 + z1 + cx
				var p110: int = p010 + 1
				var p001: int = yo1 + z0 + cx
				var p101: int = p001 + 1
				var p011: int = yo1 + z1 + cx
				var p111: int = p011 + 1
				var c000: float = gc[p000]
				var c100: float = gc[p100]
				var c010: float = gc[p010]
				var c110: float = gc[p110]
				var c001: float = gc[p001]
				var c101: float = gc[p101]
				var c011: float = gc[p011]
				var c111: float = gc[p111]
				var c_max: float = maxf(maxf(maxf(c000, c100), maxf(c010, c110)),
					maxf(maxf(c001, c101), maxf(c011, c111)))
				var c_min: float = minf(minf(minf(c000, c100), minf(c010, c110)),
					minf(minf(c001, c101), minf(c011, c111)))
				var may_cheese: bool = c_max > ct
				var all_cheese: bool = c_min > ct
				var may_spa := false
				var a000: float = 0.0
				var a100: float = 0.0
				var a010: float = 0.0
				var a110: float = 0.0
				var a001: float = 0.0
				var a101: float = 0.0
				var a011: float = 0.0
				var a111: float = 0.0
				var b000: float = 0.0
				var b100: float = 0.0
				var b010: float = 0.0
				var b110: float = 0.0
				var b001: float = 0.0
				var b101: float = 0.0
				var b011: float = 0.0
				var b111: float = 0.0
				if not all_cheese:
					a000 = ga[p000]
					a100 = ga[p100]
					a010 = ga[p010]
					a110 = ga[p110]
					a001 = ga[p001]
					a101 = ga[p101]
					a011 = ga[p011]
					a111 = ga[p111]
					var a_min: float = minf(minf(minf(a000, a100), minf(a010, a110)),
						minf(minf(a001, a101), minf(a011, a111)))
					var a_max: float = maxf(maxf(maxf(a000, a100), maxf(a010, a110)),
						maxf(maxf(a001, a101), maxf(a011, a111)))
					if a_min < band and a_max > -band:
						b000 = gb[p000]
						b100 = gb[p100]
						b010 = gb[p010]
						b110 = gb[p110]
						b001 = gb[p001]
						b101 = gb[p101]
						b011 = gb[p011]
						b111 = gb[p111]
						var b_min: float = minf(minf(minf(b000, b100), minf(b010, b110)),
							minf(minf(b001, b101), minf(b011, b111)))
						var b_max: float = maxf(maxf(maxf(b000, b100), maxf(b010, b110)),
							maxf(maxf(b001, b101), maxf(b011, b111)))
						if b_min < band and b_max > -band:
							may_spa = true
				if not may_cheese and not may_spa:
					continue
				if all_cheese and by0 > lava_y:
					var min_yh: int = by1
					for dx in range(4):
						var hr: int = (bx0 + dx) << 4
						for dz in range(4):
							min_yh = mini(min_yh, y_his[hr + bz0 + dz])
					if min_yh >= by1:
						world.fill(Vector3i(ox + bx0, by0, oz + bz0),
							Vector3i(4, by1 - by0 + 1, 4), air)
						continue
				for dx in range(4):
					var tx: float = float(dx) * 0.25
					var lx: int = bx0 + dx
					var wx: int = ox + lx
					var hr2: int = lx << 4
					var c_x00: float = c000 + (c100 - c000) * tx
					var c_x10: float = c010 + (c110 - c010) * tx
					var c_x01: float = c001 + (c101 - c001) * tx
					var c_x11: float = c011 + (c111 - c011) * tx
					var a_x00: float = a000 + (a100 - a000) * tx if may_spa else 0.0
					var a_x10: float = a010 + (a110 - a010) * tx if may_spa else 0.0
					var a_x01: float = a001 + (a101 - a001) * tx if may_spa else 0.0
					var a_x11: float = a011 + (a111 - a011) * tx if may_spa else 0.0
					var b_x00: float = b000 + (b100 - b000) * tx if may_spa else 0.0
					var b_x10: float = b010 + (b110 - b010) * tx if may_spa else 0.0
					var b_x01: float = b001 + (b101 - b001) * tx if may_spa else 0.0
					var b_x11: float = b011 + (b111 - b011) * tx if may_spa else 0.0
					for dz in range(4):
						var lz: int = bz0 + dz
						var yh: int = mini(y_his[hr2 + lz], by1)
						if yh < by0:
							continue
						var tz: float = float(dz) * 0.25
						var wz: int = oz + lz
						var c_y0: float = c_x00 + (c_x10 - c_x00) * tz
						var c_y1: float = c_x01 + (c_x11 - c_x01) * tz
						var a_y0: float = a_x00 + (a_x10 - a_x00) * tz if may_spa else 0.0
						var a_y1: float = a_x01 + (a_x11 - a_x01) * tz if may_spa else 0.0
						var b_y0: float = b_x00 + (b_x10 - b_x00) * tz if may_spa else 0.0
						var b_y1: float = b_x01 + (b_x11 - b_x01) * tz if may_spa else 0.0
						for dy in range(yh - by0 + 1):
							var wy: int = by0 + dy
							var ty: float = float(dy) * 0.25
							var carved: bool = all_cheese or (may_cheese and (c_y0 + (c_y1 - c_y0) * ty) > ct)
							if not carved and may_spa:
								var av: float = a_y0 + (a_y1 - a_y0) * ty
								if av > -band and av < band:
									var bv: float = b_y0 + (b_y1 - b_y0) * ty
									carved = bv > -band and bv < band
							if carved:
								world.edit(Vector3i(wx, wy, wz), lava if wy <= lava_y else air, &"generation")
