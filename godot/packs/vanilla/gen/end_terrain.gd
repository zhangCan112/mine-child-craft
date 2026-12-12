extends McGenerator

const _AirState := preload("res://mc_engine/public/mc_block_state.gd")

const _ISLAND_R: int = 48
const _ISLAND_TOP: int = 64
const _ISLAND_MAX_T: int = 12
const _PILLAR_R: int = 36
const _PILLAR_N: int = 10
const _PILLAR_BASE: int = 53
const _PILLAR_H_MIN: int = 12
const _PILLAR_H_SPAN: int = 24
const _OUTER_MIN_R: int = 100
const _OUTER_Y: int = 58
const _OUTER_H: int = 3
const _OUTER_FREQ: float = 0.045
const _OUTER_THRESH: float = 0.62

static var _outer: Dictionary = {}

func _init() -> void:
	stage = &"terrain"
	priority = 0

static func _noise_for(p_seed: int) -> FastNoiseLite:
	var key: int = hash([p_seed, &"end_outer"])
	if _outer.has(key):
		return _outer[key]
	var n := FastNoiseLite.new()
	n.seed = key
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = _OUTER_FREQ
	n.fractal_octaves = 1
	_outer[key] = n
	return n

func _island_block() -> McBlockState:
	if Mc.blocks.has(&"minecraft:end_stone"):
		return Mc.blocks.state(&"minecraft:end_stone")
	return Mc.blocks.state(&"minecraft:sandstone")

func apply(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> void:
	var state := {"step": 0}
	while apply_step(chunk_pos, world, _rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	if world.current_layer() != &"the_end":
		return false
	var step: int = int(state.get("step", 0))
	state["step"] = step + 1
	match step:
		0: _gen_island(chunk_pos, world)
		1: _gen_pillars(chunk_pos, world)
		2: _gen_outer(chunk_pos, world)
		_: return false
	return true

func _gen_island(chunk_pos: Vector2i, world: McWorld) -> void:
	var fill := _island_block()
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var d: float = sqrt(float(wx * wx + wz * wz))
			if d > float(_ISLAND_R):
				continue
			var t: int = maxi(1, _ISLAND_MAX_T - int(d / 4.0))
			world.fill(Vector3i(wx, _ISLAND_TOP - t + 1, wz), Vector3i(1, t, 1), fill)

func _gen_pillars(chunk_pos: Vector2i, world: McWorld) -> void:
	var obs := Mc.blocks.state(&"minecraft:obsidian")
	for i in range(_PILLAR_N):
		var ang: float = TAU * float(i) / float(_PILLAR_N)
		var px: int = roundi(float(_PILLAR_R) * cos(ang))
		var pz: int = roundi(float(_PILLAR_R) * sin(ang))
		var top: int = _PILLAR_BASE + _PILLAR_H_MIN \
			+ posmod(int(hash([world.seed, i])), _PILLAR_H_SPAN)
		for y in range(_PILLAR_BASE, top + 1):
			var p := Vector3i(px, y, pz)
			if world.chunk_of(p) != chunk_pos:
				continue
			world.edit(p, obs, &"generation")

func _gen_outer(chunk_pos: Vector2i, world: McWorld) -> void:
	var fill := _island_block()
	var n := _noise_for(world.seed)
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var d: float = sqrt(float(wx * wx + wz * wz))
			if d <= float(_OUTER_MIN_R):
				continue
			if n.get_noise_2d(wx, wz) <= _OUTER_THRESH:
				continue
			world.fill(Vector3i(wx, _OUTER_Y, wz), Vector3i(1, _OUTER_H, 1), fill)
