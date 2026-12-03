## water_plains.gd — pack
## 职责：VanillaPack 平原静水生成器（stage surface）：h < 63 的列填到海平面（源方块直接填）
## interface: apply(chunk_pos, world, rng)
## 依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类
## 可测性: tests/unit/test_terrain_plains.gd
## 禁止事项: 不做流体流动；只写本列；level 用缺省（源）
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
				# y ∈ (h, 63] 共 63 - h 格
				world.fill(Vector3i(wx, h + 1, wz), Vector3i(1, _Noise.SEA_LEVEL - h, 1), water)
