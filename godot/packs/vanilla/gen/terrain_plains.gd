## terrain_plains.gd — pack
## 职责：VanillaPack 平原地形生成器（stage terrain）：基岩 / 石 / 表土分层
## interface: apply(chunk_pos, world, rng)
## 依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类
## 可测性: tests/unit/test_terrain_plains.gd
## 禁止事项: 只写本列；rng 只用传入 rng；方块 id 经 Mc.blocks.state 取，不写死实例
extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")


func _init() -> void:
	stage = &"terrain"
	priority = 0


func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	var stone := Mc.blocks.state(&"minecraft:stone")
	var dirt := Mc.blocks.state(&"minecraft:dirt")
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var grad_p: Array[float] = [0.75, 0.5, 0.25]
	for lx in range(16):
		for lz in range(16):
			var wx: int = ox + lx
			var wz: int = oz + lz
			var h: int = _Noise.height_at(world.seed, wx, wz)
			# y = -64 基岩
			world.fill(Vector3i(wx, -64, wz), Vector3i(1, 1, 1), bedrock)
			# -63..-61 基岩按 rng 概率 0.75 / 0.5 / 0.25 逐格
			for k in range(3):
				if rng.randf() < grad_p[k]:
					world.edit(Vector3i(wx, -63 + k, wz), bedrock, &"generation")
			# -60..h-3 石
			world.fill(Vector3i(wx, -60, wz), Vector3i(1, h - 2 + 60, 1), stone)
			# h-2..h-1 泥土
			world.fill(Vector3i(wx, h - 2, wz), Vector3i(1, 2, 1), dirt)
			# y = h：h >= 63 草，否则泥土
			if h >= _Noise.SEA_LEVEL:
				world.edit(Vector3i(wx, h, wz), grass, &"generation")
			else:
				world.edit(Vector3i(wx, h, wz), dirt, &"generation")
