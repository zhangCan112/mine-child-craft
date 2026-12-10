extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")

const SCRIPT_KEY: String = "res://packs/vanilla/gen/trees_oak.gd"

const _CORNER_KEYS: Array = [[-2, -2], [2, -2], [-2, 2], [2, 2]]

func _init() -> void:
	stage = &"decorate"
	priority = 20

static func tree_positions_for(p_seed: int, cx: int, cz: int) -> Array:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([p_seed, cx, cz, SCRIPT_KEY])
	var out: Array = []
	if rng.randf() >= 0.4:
		return out
	var lx: int = rng.randi_range(2, 14)
	var lz: int = rng.randi_range(2, 14)
	var th: int = rng.randi_range(4, 6)
	var corners: Array = []
	for i in range(8):
		corners.append(rng.randf() < 0.5)
	var base: int = _Noise.height_at(p_seed, (cx << 4) + lx, (cz << 4) + lz)
	if base < _Noise.SEA_LEVEL:
		return out
	return [{"lx": lx, "lz": lz, "th": th, "base": base, "corners": corners}]

static func tree_cells(t: Dictionary, nc: Vector2i) -> Array[Vector3i]:
	var tx: int = (nc.x << 4) + int(t.lx)
	var tz: int = (nc.y << 4) + int(t.lz)
	var base: int = int(t.base)
	var th: int = int(t.th)
	var out: Array[Vector3i] = []
	for y in range(base + 1, base + th + 1):
		out.append(Vector3i(tx, y, tz))
	for li in range(2):
		var ly: int = base + th - 2 + li
		for lx2 in range(-2, 3):
			for lz2 in range(-2, 3):
				if lx2 == 0 and lz2 == 0:
					continue
				if absi(lx2) == 2 and absi(lz2) == 2:
					var ci: int = _CORNER_KEYS.find([lx2, lz2])
					if (t.corners as Array)[li * 4 + ci]:
						continue
				out.append(Vector3i(tx + lx2, ly, tz + lz2))
	for lx2 in range(-1, 2):
		for lz2 in range(-1, 2):
			if lx2 == 0 and lz2 == 0:
				continue
			out.append(Vector3i(tx + lx2, base + th, tz + lz2))
	for d: Vector2i in [Vector2i.ZERO, Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		out.append(Vector3i(tx + d.x, base + th + 1, tz + d.y))
	return out

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var log_b := Mc.blocks.state(&"minecraft:oak_log")
	var leaf_b := Mc.blocks.state(&"minecraft:oak_leaves")
	var wseed: int = world.seed
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := chunk_pos + Vector2i(dcx, dcz)
			for t in tree_positions_for(wseed, nc.x, nc.y):
				_place_tree(chunk_pos, world, nc, t, log_b, leaf_b)

func _place_tree(chunk_pos: Vector2i, world: McWorld, nc: Vector2i, t: Dictionary,
		log_b: McBlockState, leaf_b: McBlockState) -> void:
	var cells := tree_cells(t, nc)
	var th := int(t.th)
	for i in range(cells.size()):
		var pos: Vector3i = cells[i]
		if world.chunk_of(pos) != chunk_pos:
			continue
		if i < th:
			world.edit(pos, log_b, &"generation")
		elif world.get_block(pos).is_air():
			world.edit(pos, leaf_b, &"generation")
