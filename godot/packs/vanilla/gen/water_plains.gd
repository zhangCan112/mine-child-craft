extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")

func _init() -> void:
	stage = &"surface"
	priority = 0

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var water := Mc.blocks.state(&"minecraft:water")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var h: int = _Noise.height_at(world.seed, wx, wz)
			if h < _Noise.SEA_LEVEL:
				world.fill(Vector3i(wx, h + 1, wz), Vector3i(1, _Noise.SEA_LEVEL - h, 1), water)
