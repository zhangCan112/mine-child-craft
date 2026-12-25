extends McGenerator

const _Topo := preload("res://mc_engine/internal/world_topology.gd")

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var id := &"minecraft:bedrock" if Mc.blocks.has(&"minecraft:bedrock") else &"minecraft:stone"
	var st := Mc.blocks.state(id)
	for x in range(16):
		for z in range(16):
			world.edit(Vector3i((chunk_pos.x << 4) + x, _Topo._MIN_Y, (chunk_pos.y << 4) + z), st)
	set_meta(&"writes", int(get_meta(&"writes", 0)) + 16 * 16)
	set_meta(&"layers", int(get_meta(&"layers", 0)) + 1)
