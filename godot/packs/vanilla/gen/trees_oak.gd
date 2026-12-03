## trees_oak.gd — pack
## 职责：VanillaPack 平原橡树生成器（stage decorate）：跨界契约——±1 邻域确定性计算、只写本列
## interface: tree_positions_for(seed, cx, cz) -> Array / apply(chunk_pos, world, rng)
## 依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类
## 可测性: tests/unit/test_terrain_plains.gd（边界树冠 / 顺序无关）
## 禁止事项: 树干 lx,lz ≤ 14 保证特征只跨 ±1 邻域（14+2=16 恰入右列；票面 [2,13] 无法满足验收③ lx≥14，偏差记录在票尾）；叶写前查 is_air；rng 派生只经 (seed, cx, cz, 本脚本路径)
extends McGenerator

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")
# 本脚本路径（rng 派生键；与 _gen_chunk 的 gen.get_script().resource_path 同源）
const SCRIPT_KEY: String = "res://packs/vanilla/gen/trees_oak.gd"

# 叶角标记：两层 5×5 各 4 角，顺序 = 下层 (−2,−2)(2,−2)(−2,2)(2,2) → 上层同序
const _CORNER_KEYS: Array = [[-2, -2], [2, -2], [-2, 2], [2, 2]]


func _init() -> void:
	stage = &"decorate"
	priority = 20


# 树参数纯函数：rng 消费顺序固定 = 有无树 → lx → lz → 干高 → 8 个叶角；只保留 h ≥ 63 的树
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


func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var log_b := Mc.blocks.state(&"minecraft:oak_log")
	var leaf_b := Mc.blocks.state(&"minecraft:oak_leaves")
	var wseed: int = world.seed
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := chunk_pos + Vector2i(dcx, dcz)
			for t in tree_positions_for(wseed, nc.x, nc.y):
				_place_tree(chunk_pos, world, nc, t, log_b, leaf_b)


# 按树参数逐格计算世界坐标，只 edit 落在本列的格
func _place_tree(chunk_pos: Vector2i, world: McWorld, nc: Vector2i, t: Dictionary,
		log_b: McBlockState, leaf_b: McBlockState) -> void:
	var tx: int = (nc.x << 4) + int(t.lx)
	var tz: int = (nc.y << 4) + int(t.lz)
	var base: int = t.base
	var th: int = t.th
	# 干：base+1 .. base+th（无条件写）
	for y in range(base + 1, base + th + 1):
		_edit_own(chunk_pos, world, Vector3i(tx, y, tz), log_b)
	# 叶：base+th-2 .. base+th-1 两层 5×5 去随机角
	for li in range(2):
		var ly: int = base + th - 2 + li
		for lx2 in range(-2, 3):
			for lz2 in range(-2, 3):
				if lx2 == 0 and lz2 == 0:
					continue
				if absi(lx2) == 2 and absi(lz2) == 2:
					var ci: int = _CORNER_KEYS.find([lx2, lz2])
					if t.corners[li * 4 + ci]:
						continue
				_leaf_own(chunk_pos, world, Vector3i(tx + lx2, ly, tz + lz2), leaf_b)
	# base+th 一层 3×3
	for lx2 in range(-1, 2):
		for lz2 in range(-1, 2):
			if lx2 == 0 and lz2 == 0:
				continue
			_leaf_own(chunk_pos, world, Vector3i(tx + lx2, base + th, tz + lz2), leaf_b)
	# base+th+1 十字形
	for d in [Vector2i.ZERO, Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		_leaf_own(chunk_pos, world, Vector3i(tx + d.x, base + th + 1, tz + d.y), leaf_b)


func _edit_own(chunk_pos: Vector2i, world: McWorld, pos: Vector3i, block: McBlockState) -> void:
	if world.chunk_of(pos) == chunk_pos:
		world.edit(pos, block, &"generation")


func _leaf_own(chunk_pos: Vector2i, world: McWorld, pos: Vector3i, leaf_b: McBlockState) -> void:
	if world.chunk_of(pos) == chunk_pos and world.get_block(pos).is_air():
		world.edit(pos, leaf_b, &"generation")
