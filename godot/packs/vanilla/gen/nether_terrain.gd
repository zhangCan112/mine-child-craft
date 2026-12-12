extends McGenerator

const _AirState := preload("res://mc_engine/public/mc_block_state.gd")

const _TOP_Y: int = 127
const _FLOOR_TOP: int = 27
const _SEA_MIN: int = 28
const _SEA_MAX: int = 31
const _CEIL_MIN: int = 121
const _CAVE_FREQ: float = 0.06
const _CAVE_THRESH: float = 0.45
const _GLOW_TRIES: int = 6
const _GLOW_MIN_Y: int = 112
const _GLOW_MAX_Y: int = 119

static var _caves: Dictionary = {}

func _init() -> void:
	stage = &"terrain"
	priority = 0

static func _noise_for(p_seed: int) -> FastNoiseLite:
	var key: int = hash([p_seed, &"nether_cave"])
	if _caves.has(key):
		return _caves[key]
	var n := FastNoiseLite.new()
	n.seed = key
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = _CAVE_FREQ
	n.fractal_octaves = 1
	_caves[key] = n
	return n

func _fill_block() -> McBlockState:
	if Mc.blocks.has(&"minecraft:netherrack"):
		return Mc.blocks.state(&"minecraft:netherrack")
	return Mc.blocks.state(&"minecraft:stone")

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var state := {"step": 0}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	if world.current_layer() != &"nether":
		return false
	var step: int = int(state.get("step", 0))
	state["step"] = step + 1
	var caves := _noise_for(world.seed)
	match step:
		0: _gen_base(chunk_pos, world)
		1: _gen_caves(chunk_pos, world, caves, 32, 63)
		2: _gen_caves(chunk_pos, world, caves, 64, 95)
		3: _gen_caves(chunk_pos, world, caves, 96, 120)
		4: _gen_ceiling(chunk_pos, world)
		5: _gen_glowstone(chunk_pos, world, rng)
		_: return false
	return true

func _gen_base(chunk_pos: Vector2i, world: McWorld) -> void:
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	var lava := Mc.blocks.state(&"minecraft:lava")
	var fill := _fill_block()
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			world.edit(Vector3i(wx, 0, wz), bedrock, &"generation")
			world.fill(Vector3i(wx, 1, wz), Vector3i(1, _FLOOR_TOP, 1), fill)
			world.fill(Vector3i(wx, _SEA_MIN, wz), Vector3i(1, _SEA_MAX - _SEA_MIN + 1, 1), lava)

func _gen_caves(chunk_pos: Vector2i, world: McWorld, caves: FastNoiseLite, y0: int,
		y1: int) -> void:
	var fill := _fill_block()
	var air: McBlockState = _AirState.new()
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			for y in range(y0, y1 + 1):
				var carved: bool = caves.get_noise_3d(wx, y, wz) > _CAVE_THRESH
				world.edit(Vector3i(wx, y, wz), air if carved else fill, &"generation")

func _gen_ceiling(chunk_pos: Vector2i, world: McWorld) -> void:
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	var fill := _fill_block()
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			world.fill(Vector3i(wx, _CEIL_MIN, wz), Vector3i(1, _TOP_Y - _CEIL_MIN, 1), fill)
			world.edit(Vector3i(wx, _TOP_Y, wz), bedrock, &"generation")

func _gen_glowstone(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	if not Mc.blocks.has(&"minecraft:glowstone"):
		return
	var glow := Mc.blocks.state(&"minecraft:glowstone")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for i in range(_GLOW_TRIES):
		var wx: int = ox + rng.randi_range(0, 15)
		var wz: int = oz + rng.randi_range(0, 15)
		var y: int = rng.randi_range(_GLOW_MIN_Y, _GLOW_MAX_Y)
		var roof := world.get_block(Vector3i(wx, y + 1, wz))
		if roof == null or (roof as McBlockState).is_air():
			continue
		var hang: int = rng.randi_range(1, 3)
		for k in range(hang):
			var p := Vector3i(wx, y - k, wz)
			var st := world.get_block(p)
			if st != null and not (st as McBlockState).is_air():
				break
			world.edit(p, glow, &"generation")
