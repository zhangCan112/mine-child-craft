## test_world_topology.gd — test
## 职责：W1-03 坐标换算用例 —— 负坐标 chunk/in_chunk/origin、区段索引、in_world 边界、floor_pos、1000 随机点恒等式
## interface: test_chunk_negative / test_section_index / test_in_world / test_floor_pos / test_random_roundtrip
## 依赖: internal/world_topology.gd（纯函数）、GUT
## 可测性: headless GUT 跑，判定 = 退出码 + junit
extends GutTest

const Topo := preload("res://mc_engine/internal/world_topology.gd")


func test_chunk_negative() -> void:
	var c := Topo.chunk_of(Vector3i(-1, 64, -17))
	assert_eq(c, Vector2i(-1, -2), "chunk_of(-1,64,-17)")
	var ic := Topo.in_chunk(Vector3i(-1, 64, -17))
	assert_eq(ic, Vector3i(15, 64, 15), "in_chunk y 原样")
	assert_eq(Topo.chunk_of(Vector3i(-16, 0, -32)), Vector2i(-1, -2), "chunk_of(-16,-32)")
	assert_eq(Topo.chunk_origin(Vector2i(-1, -2)), Vector3i(-16, 0, -32), "chunk_origin")


func test_section_index() -> void:
	assert_eq(Topo.section_of(-64), 0, "section_of(-64)")
	assert_eq(Topo.in_section(-64), 0, "in_section(-64)")
	assert_eq(Topo.section_of(-1), 3, "section_of(-1)")
	assert_eq(Topo.in_section(-1), 15, "in_section(-1)")
	assert_eq(Topo.section_of(319), 23, "section_of(319)")
	assert_eq(Topo.in_section(319), 15, "in_section(319)")
	assert_eq(Topo.section_of(0), 4, "section_of(0)")


func test_in_world() -> void:
	assert_true(Topo.in_world(-64), "-64 在世界内")
	assert_true(Topo.in_world(319), "319 在世界内")
	assert_false(Topo.in_world(-65), "-65 越界")
	assert_false(Topo.in_world(320), "320 越界")


func test_floor_pos() -> void:
	assert_eq(Topo.floor_pos(Vector3(-0.2, 1.7, 3.0)), Vector3i(-1, 1, 3), "floor 负数不截断")
	assert_eq(Topo.cell_center(Vector3i(1, 2, 3)), Vector3(1.5, 2.5, 3.5), "cell_center")


# chunk_origin(chunk_of(p)) + in_chunk(p) == p，对 1000 个含负坐标的随机点成立
func test_random_roundtrip() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261203
	for n in range(1000):
		var p := Vector3i(
			rng.randi_range(-4096, 4095),
			rng.randi_range(-64, 319),
			rng.randi_range(-4096, 4095))
		var origin := Topo.chunk_origin(Topo.chunk_of(p))
		var local := Topo.in_chunk(p)
		assert_eq(origin + local, p, "第 %d 点 roundtrip %s" % [n, p])
