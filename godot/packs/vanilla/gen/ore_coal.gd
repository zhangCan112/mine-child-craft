## ore_coal.gd — pack
## 职责：VanillaPack 煤矿团生成器（stage decorate）：随机游走小团，只替换当前为石头的格
## interface: apply(chunk_pos, world, rng)
## 依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类
## 可测性: tests/unit/test_terrain_plains.gd
## 禁止事项: rng 只用传入 rng 且消费顺序固定（团数 → 中心 → 团长 → 逐步游走）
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
			# 世界坐标口径：chunk_of/get_block/edit 都收世界坐标，局部 px/pz 必须加区块原点
			var pos := Vector3i(ox + px, py, oz + pz)
			if world.chunk_of(pos) == chunk_pos and world.get_block(pos).def_id == &"minecraft:stone":
				world.edit(pos, coal, &"generation")
			# 随机游走一步（三轴各自 -1/0/1，消费顺序固定）
			px += rng.randi_range(-1, 1)
			py += rng.randi_range(-1, 1)
			pz += rng.randi_range(-1, 1)
