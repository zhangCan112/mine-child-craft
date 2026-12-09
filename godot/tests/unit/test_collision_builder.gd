## test_collision_builder.gd — test
## 职责: 票 R2-12 乙 验收——区段碰撞盒构建（internal/collision_builder.gd）纯函数：全空 → 0 盒；平地层 → 1 盒；随机 20 个 8³ 位图（噪声 / 树冠 / 洞 / 阶梯）盒体积和 == 实心格数、逐格覆盖恰一次（即两两不重叠）、非实心格不被覆盖；solid_bitmap 按实心调色板出位图
## interface: test_all_empty / test_flat_layer / test_random_patterns / test_stairs_shape / test_solid_bitmap（GUT）
## 依赖: internal/collision_builder.gd（白盒，测试允许）、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；随机形态用固定种子（可复现）
## 禁止事项: 不碰 addons/；不改引擎；MC 数值不在此出现（8 / 20 / 种子 = 测试结构值）
extends GutTest

const CB := preload("res://mc_engine/internal/collision_builder.gd")

const N := 8
const PATTERNS := 20
const SEED := 20261209


func _bitmap(fill: Callable) -> PackedByteArray:
	var b := PackedByteArray()
	b.resize(N * N * N)
	for y in range(N):
		for z in range(N):
			for x in range(N):
				b[N * N * y + N * z + x] = 1 if bool(fill.call(x, y, z)) else 0
	return b


func _check(name: String, b: PackedByteArray) -> void:
	var boxes := CB.merge(b)
	var cover := PackedByteArray()
	cover.resize(b.size())
	var vol := 0
	var n_solid := 0
	for i in range(b.size()):
		n_solid += b[i]
	for k in range(CB.shape_count(boxes)):
		var o: int = k * 6
		vol += boxes[o + 3] * boxes[o + 4] * boxes[o + 5]
		assert_true(boxes[o] >= 0 and boxes[o + 1] >= 0 and boxes[o + 2] >= 0
			and boxes[o] + boxes[o + 3] <= N and boxes[o + 1] + boxes[o + 4] <= N
			and boxes[o + 2] + boxes[o + 5] <= N, "%s：盒 %d 在界内" % [name, k])
		assert_true(boxes[o + 3] >= 1 and boxes[o + 4] >= 1 and boxes[o + 5] >= 1, "%s：盒 %d 边长 ≥ 1" % [name, k])
		for y in range(boxes[o + 1], boxes[o + 1] + boxes[o + 4]):
			for z in range(boxes[o + 2], boxes[o + 2] + boxes[o + 5]):
				for x in range(boxes[o], boxes[o] + boxes[o + 3]):
					cover[N * N * y + N * z + x] += 1
	assert_eq(vol, n_solid, "%s：盒体积和 == 实心格数" % name)
	var ok := true
	for i in range(b.size()):
		if (b[i] == 1 and cover[i] != 1) or (b[i] == 0 and cover[i] != 0):
			ok = false
	assert_true(ok, "%s：实心格恰覆盖一次、非实心格不覆盖（即两两不重叠）" % name)
	print("[collision_builder] %s solid=%d boxes=%d" % [name, n_solid, CB.shape_count(boxes)])


func test_all_empty() -> void:
	assert_eq(CB.merge(_bitmap(func(_x: int, _y: int, _z: int) -> bool: return false)).size(), 0, "全空 → 0 盒")


func test_flat_layer() -> void:
	var boxes := CB.merge(_bitmap(func(_x: int, y: int, _z: int) -> bool: return y == 3))
	assert_eq(CB.shape_count(boxes), 1, "平地层 → 1 盒")
	if boxes.size() == 6:
		assert_eq([boxes[0], boxes[1], boxes[2], boxes[3], boxes[4], boxes[5]], [0, 3, 0, N, 1, N], "整层一盒")


func _shape(kind: int, x: int, y: int, z: int, r: RandomNumberGenerator) -> bool:
	if kind == 0:
		return r.randf() < 0.3  # 噪声
	if kind == 1:
		return y >= 3 and y <= 6 and r.randf() < 0.75  # 树冠：中层密、带洞
	if kind == 2:
		var d := Vector3(x - 3.5, y - 3.5, z - 3.5).length()
		return y < 6 and d > 2.2  # 洞：下部实心，中间挖球
	return y <= (x + z) / 4  # 阶梯


func test_random_patterns() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = SEED
	for i in range(PATTERNS):
		var kind: int = i % 4
		var r := rng
		_check("形态%d-%02d" % [kind, i], _bitmap(func(x: int, y: int, z: int) -> bool: return _shape(kind, x, y, z, r)))


func test_stairs_shape() -> void:
	var boxes := CB.merge(_bitmap(func(x: int, _y: int, z: int) -> bool: return (x + z) % 16 < 8))
	assert_gt(CB.shape_count(boxes), 0, "斜面有盒")
	_check("斜面", _bitmap(func(x: int, _y: int, z: int) -> bool: return (x + z) % 16 < 8))


func test_solid_bitmap() -> void:
	var pal_solid := PackedByteArray([0, 1, 0, 1])
	var ids := PackedByteArray([0, 1, 2, 3, 1, 1])
	var bm := CB.solid_bitmap(ids, pal_solid)
	assert_eq(Array(bm), [0, 1, 0, 1, 1, 1], "solid_bitmap 按实心调色板出位图")
	assert_eq(bm.size(), ids.size(), "位图长度 = ids 长度")
