extends McGenerator

const _ROW_STEP: int = 4
const _ROWS: int = 16
const _QUART: int = 4
const _SECTIONS: int = 24
const _MIN_Y: int = -64

func _init() -> void:
	stage = &"terrain"
	priority = 0
	set_meta(&"profile", "basement")

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var state := {"row": 0, "biome": 0}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var row := int(state.get("row", 0))
	if row < _ROWS:
		_terrain_rows(ox, oz, row, mini(row + _ROW_STEP, _ROWS), world)
		state["row"] = mini(row + _ROW_STEP, _ROWS)
		return true
	var cell := int(state.get("biome", 0))
	if cell < _QUART * _QUART:
		_biome_column(ox, oz, cell & 3, cell >> 2, world)
		state["biome"] = cell + 1
		return cell + 1 < _QUART * _QUART
	return false

func _terrain_rows(ox: int, oz: int, from: int, to: int, world: McWorld) -> void:
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	var stone := Mc.blocks.state(&"minecraft:stone")
	var dirt := Mc.blocks.state(&"minecraft:dirt")
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	for lx in range(from, to):
		for lz in range(_ROWS):
			var wx: int = ox + lx
			var wz: int = oz + lz
			world.fill(Vector3i(wx, _MIN_Y, wz), Vector3i(1, 2, 1), bedrock)
			world.fill(Vector3i(wx, _MIN_Y + 2, wz), Vector3i(1, 121, 1), stone)
			world.edit(Vector3i(wx, 0, wz), bedrock, &"generation")
			world.fill(Vector3i(wx, 59, wz), Vector3i(1, 3, 1), dirt)
			world.edit(Vector3i(wx, 62, wz), grass, &"generation")

func _biome_column(ox: int, oz: int, bx: int, bz: int, world: McWorld) -> void:
	var wx: int = ox + (bx << 2)
	var wz: int = oz + (bz << 2)
	for sy in range(_SECTIONS):
		var y_base: int = _MIN_Y + (sy << 4)
		for by in range(_QUART):
			world.set_biome(Vector3i(wx, y_base + (by << 2), wz), &"minecraft:plains")
