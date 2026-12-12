extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const Blend := preload("res://mc_engine/internal/biome_blend.gd")

const PLAINS_GRASS := [100, 200, 60]
const DESERT_GRASS := [220, 170, 40]
const FALLBACK := Color(0.25, 0.5, 0.75)

var _rule_handles: Array[int] = []

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 包载入")

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)

func _put_column_at(c: Vector2i) -> void:
	var col := _Column.new(c.x, c.y)
	col.state = _Column._GENERATED
	Mc.world._put_column(c, col)

func _push(extra: Dictionary) -> void:
	_rule_handles.append(FX.push_rules(extra))

func _put_half_half_column() -> void:
	_put_column_at(Vector2i.ZERO)
	for x in range(16):
		for z in range(16):
			var b := &"minecraft:plains" if x < 8 else &"minecraft:desert"
			Mc.world.set_biome(Vector3i(x, 0, z), b)

func _push_grass_colors(radius: int) -> void:
	_push({
		"biome_colors": {
			"minecraft:plains": {"grass": PLAINS_GRASS},
			"minecraft:desert": {"grass": DESERT_GRASS},
		},
		"biome_blend_radius": radius,
	})

func test_biome_3d_storage_read_write() -> void:
	_put_column_at(Vector2i.ZERO)
	Mc.world.set_biome(Vector3i(0, -64, 0), &"minecraft:desert")
	Mc.world.set_biome(Vector3i(15, 0, 15), &"minecraft:forest")
	Mc.world.set_biome(Vector3i(8, 200, 8), &"minecraft:lush_caves")
	assert_eq(Mc.world.get_biome(Vector3i(0, -64, 0)), &"minecraft:desert", "底部亚格精确返回")
	assert_eq(Mc.world.get_biome(Vector3i(15, 0, 15)), &"minecraft:forest", "sy=4 亚格精确返回")
	assert_eq(Mc.world.get_biome(Vector3i(8, 200, 8)), &"minecraft:lush_caves", "sy=16 亚格精确返回")
	assert_eq(Mc.world.get_biome(Vector3i(15, -64, 15)), &"", "同列未写亚格返回空")
	assert_eq(Mc.world.get_biome(Vector3i(100, 0, 0)), &"", "未加载列返回空")

func test_blend_cross_fade_smooth() -> void:
	_put_half_half_column()
	_push_grass_colors(2)
	var prev := -1
	for x in range(5, 11):
		var c := Blend.sample_color(Mc.world, Vector3i(x, 0, 8), &"grass", FALLBACK)
		assert_gt(c.r8, prev, "x=%d 草色 R 随距边界距离单调平滑过渡" % x)
		prev = c.r8
	assert_eq(prev, DESERT_GRASS[0], "沙漠侧收敛到纯沙漠色")

func test_blend_boundary_between() -> void:
	_put_half_half_column()
	_push_grass_colors(2)
	var mid := Blend.sample_color(Mc.world, Vector3i(8, 0, 8), &"grass", FALLBACK)
	assert_gt(mid.r8, PLAINS_GRASS[0], "R 严格高于平原端")
	assert_lt(mid.r8, DESERT_GRASS[0], "R 严格低于沙漠端")
	assert_lt(mid.g8, PLAINS_GRASS[1], "G 严格低于平原端")
	assert_gt(mid.g8, DESERT_GRASS[1], "G 严格高于沙漠端")
	assert_lt(mid.b8, PLAINS_GRASS[2], "B 严格低于平原端")
	assert_gt(mid.b8, DESERT_GRASS[2], "B 严格高于沙漠端")

func test_blend_radius_zero_degenerates() -> void:
	_put_half_half_column()
	_push_grass_colors(0)
	var edge := Blend.sample_color(Mc.world, Vector3i(8, 0, 8), &"grass", FALLBACK)
	assert_eq(edge.r8, DESERT_GRASS[0], "半径 0 边界格退化为单格 R")
	assert_eq(edge.g8, DESERT_GRASS[1], "半径 0 边界格退化为单格 G")
	assert_eq(edge.b8, DESERT_GRASS[2], "半径 0 边界格退化为单格 B")

func test_blend_zero_pack_fallback() -> void:
	_put_half_half_column()
	_push({"biome_colors": {}, "biome_blend_radius": 2})
	assert_eq(Blend.sample_color(Mc.world, Vector3i(8, 0, 8), &"grass", FALLBACK), FALLBACK,
		"空 biome_colors 采样直接回 fallback")
	assert_eq(Blend.biome_color(&"minecraft:plains", &"grass", FALLBACK), FALLBACK,
		"空 biome_colors 单格查询回 fallback")

func test_biome_color_single_cell() -> void:
	_put_half_half_column()
	_push_grass_colors(2)
	var p := Blend.biome_color(&"minecraft:plains", &"grass", FALLBACK)
	assert_eq(p.r8, PLAINS_GRASS[0], "plains grass R")
	assert_eq(p.g8, PLAINS_GRASS[1], "plains grass G")
	assert_eq(p.b8, PLAINS_GRASS[2], "plains grass B")
	assert_eq(Blend.biome_color(&"minecraft:ocean", &"grass", FALLBACK), FALLBACK,
		"未配置群系回 fallback")

func test_spawn_ctx_reads_column_biome() -> void:
	_put_column_at(Vector2i.ZERO)
	for x in range(16):
		for z in range(16):
			Mc.world.set_biome(Vector3i(x, 0, z), &"minecraft:desert")
	_push({"biome_spawn_tables": {"minecraft:desert": {"passive": {"minecraft:rabbit": 10}}}})
	var col: RefCounted = Mc.world._column_at(Vector2i.ZERO)
	var ctx := SpawnEngine._build_ctx(Mc.world, Vector3(0.5, 1, 0.5), col, Vector2i.ZERO, 0, 0, 1)
	assert_eq(ctx["biome"], &"minecraft:desert", "ctx.biome 读体素所在群系")
	assert_eq(SpawnEngine._table_weight_total(&"passive", &"minecraft:desert"), 10,
		"群系表权重替代通用表")
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261212
	var def := SpawnEngine._pick_def(rng, &"passive", &"minecraft:desert")
	assert_ne(def, null, "群系表抽中定义")
	if def != null:
		assert_eq(def.id, &"minecraft:rabbit", "选表命中 rabbit")
		assert_eq(def.category, &"passive", "类别保持 passive")
	_put_column_at(Vector2i(1, 0))
	var col2: RefCounted = Mc.world._column_at(Vector2i(1, 0))
	var ctx2 := SpawnEngine._build_ctx(Mc.world, Vector3(16.5, 1, 0.5), col2, Vector2i(1, 0), 0, 0, 1)
	assert_eq(ctx2["biome"], &"minecraft:plains", "未写群系回落 plains")
