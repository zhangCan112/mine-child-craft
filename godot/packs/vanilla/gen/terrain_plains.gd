extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")
const _ROWS: int = 16

func _init() -> void:
	stage = &"terrain"
	priority = 0

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var state := {"row": 0}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator, state: Dictionary) -> bool:
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	var stone := Mc.blocks.state(&"minecraft:stone")
	var dirt := Mc.blocks.state(&"minecraft:dirt")
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var grad_p: Array[float] = [0.75, 0.5, 0.25]
	var lx: int = int(state.get("row", 0))
	if lx >= _ROWS:
		return false
	for lz in range(_ROWS):
		var wx: int = ox + lx
		var wz: int = oz + lz
		var h: int = _Noise.height_at(world.seed, wx, wz)
		world.fill(Vector3i(wx, -64, wz), Vector3i(1, 1, 1), bedrock)
		for k in range(3):
			if rng.randf() < grad_p[k]:
				world.edit(Vector3i(wx, -63 + k, wz), bedrock, &"generation")
		world.fill(Vector3i(wx, -60, wz), Vector3i(1, h - 2 + 60, 1), stone)
		world.fill(Vector3i(wx, h - 2, wz), Vector3i(1, 2, 1), dirt)
		if h >= _Noise.SEA_LEVEL:
			world.edit(Vector3i(wx, h, wz), grass, &"generation")
		else:
			world.edit(Vector3i(wx, h, wz), dirt, &"generation")
	state["row"] = lx + 1
	return lx + 1 < _ROWS
