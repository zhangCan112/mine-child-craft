extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")

func _init() -> void:
	stage = &"decorate"
	priority = 10

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var coal := Mc.blocks.state(&"minecraft:coal_ore")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var blob_n: int = rng.randi_range(0, 2)
	for b in range(blob_n):
		var px: int = rng.randi_range(0, 15)
		var pz: int = rng.randi_range(0, 15)
		var h: int = _Noise.height_at(world.seed, ox + px, oz + pz)
		var y_top: int = h - 4
		var py: int = rng.randi_range(-32, y_top)
		var steps: int = rng.randi_range(4, 8)
		for s in range(steps):
			var pos := Vector3i(ox + px, py, oz + pz)
			if world.chunk_of(pos) == chunk_pos and world.get_block(pos).def_id == &"minecraft:stone":
				world.edit(pos, coal, &"generation")
			px += rng.randi_range(-1, 1)
			py += rng.randi_range(-1, 1)
			pz += rng.randi_range(-1, 1)
