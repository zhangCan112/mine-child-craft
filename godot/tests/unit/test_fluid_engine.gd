extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FluidScript := preload("res://mc_engine/internal/fluid_engine.gd")
const VANILLA := "res://packs/vanilla"

const WATER := &"minecraft:water"
const LAVA := &"minecraft:lava"
const STONE := &"minecraft:stone"
const COBBLE := &"minecraft:cobblestone"
const OBSIDIAN := &"minecraft:obsidian"
const TORCH := &"minecraft:torch"

const GROUND := 0
const PLANE := 1
const SRC := Vector3i(4, PLANE, 4)
const TORCH_POS := Vector3i(5, PLANE, 4)

func after_each() -> void:
	_WorldReset.reset_all(self)

func _setup_cols() -> void:
	for cx in [-1, 0]:
		for cz in [-1, 0]:
			var col := ColumnScript.new(cx, cz)
			col.state = ColumnScript._GENERATED
			Mc.world._put_column(Vector2i(cx, cz), col)

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < 6000:
		guard += 1
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame

func _fill_ground(radius: int) -> void:
	for x in range(SRC.x - radius, SRC.x + radius + 1):
		for z in range(SRC.z - radius, SRC.z + radius + 1):
			assert_true(Mc.world.edit(Vector3i(x, GROUND, z), Mc.blocks.state(STONE), &"generation"))

func _place_water(pos: Vector3i, lvl: int = 8) -> bool:
	return Mc.world.edit(pos, Mc.blocks.state(WATER, {&"level": lvl}), &"pack")

func _area_dry() -> bool:
	for x in range(-8, 9):
		for z in range(-8, 9):
			if Mc.world.fluid_level(Vector3i(SRC.x + x, PLANE, SRC.z + z)) != -1:
				return false
	return true

func _torch_items() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			var s: Dictionary = e.data.get("stack", {})
			if StringName(String(s.get("item_id", ""))) == TORCH:
				out.append(e)
	return out

func test_water_spreads_seven_steps_on_flat_ground() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	assert_eq(Mc.world.fluid_level(SRC), -1, "前置：源格为空气")
	assert_true(_place_water(SRC))
	assert_eq(Mc.world.fluid_level(SRC), 8, "放置后为源 8")
	await _ticks(4)
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(1, 0, 0)), -1, "第 4 tick 未扩散（5 tick 节奏）")
	await _ticks(36)
	for i in range(1, 8):
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(i, 0, 0)), 8 - i, "东向 %d 格 level" % i)
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(-i, 0, 0)), 8 - i, "西向 %d 格 level" % i)
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, i)), 8 - i, "南向 %d 格 level" % i)
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, -i)), 8 - i, "北向 %d 格 level" % i)
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(8, 0, 0)), -1, "第 8 格为空气")

func test_lava_spreads_three_steps_on_flat_ground() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	assert_true(Mc.world.edit(SRC, Mc.blocks.state(LAVA), &"pack"))
	await _ticks(29)
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(1, 0, 0)), -1, "第 29 tick 未扩散（30 tick 节奏）")
	await _ticks(95)
	for i in range(1, 4):
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(i, 0, 0)), 8 - 2 * i, "东向 %d 格 level" % i)
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(-i, 0, 0)), 8 - 2 * i, "西向 %d 格 level" % i)
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, i)), 8 - 2 * i, "南向 %d 格 level" % i)
		assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, -i)), 8 - 2 * i, "北向 %d 格 level" % i)
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(4, 0, 0)), -1, "第 4 格为空气")

func test_water_prefers_pit_and_flows_down() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	assert_true(Mc.world.edit(Vector3i(6, GROUND, 4), McBlockState.new(), &"generation"))
	assert_true(Mc.world.edit(Vector3i(6, GROUND - 1, 4), Mc.blocks.state(STONE), &"generation"))
	assert_true(_place_water(SRC))
	await _ticks(20)
	assert_eq(Mc.world.fluid_level(Vector3i(5, PLANE, 4)), 7, "东侧坑口沿 7")
	assert_eq(Mc.world.fluid_level(Vector3i(6, PLANE, 4)), 6, "坑口 6")
	assert_eq(Mc.world.fluid_level(Vector3i(6, GROUND, 4)), 7, "坑底承接下落 7")
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(-1, 0, 0)), -1, "西 1 格未蔓延")
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, 1)), -1, "南 1 格未蔓延")
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, -1)), -1, "北 1 格未蔓延")
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(-2, 0, 0)), -1, "西 2 格未蔓延")
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, 2)), -1, "南 2 格未蔓延")
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(0, 0, -2)), -1, "北 2 格未蔓延")
	assert_eq(Mc.world.fluid_level(Vector3i(7, PLANE, 4)), -1, "坑填满后水不越过坑继续东扩")

func test_infinite_source_pool_refills_after_dig() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	for x in range(3, 7):
		for z in range(3, 7):
			if (x == 4 or x == 5) and (z == 4 or z == 5):
				continue
			assert_true(Mc.world.edit(Vector3i(x, PLANE, z), Mc.blocks.state(STONE), &"generation"))
	var a := Vector3i(4, PLANE, 4)
	var b := Vector3i(5, PLANE, 4)
	var c := Vector3i(4, PLANE, 5)
	var d := Vector3i(5, PLANE, 5)
	assert_true(_place_water(a))
	assert_true(_place_water(d))
	await _ticks(12)
	assert_eq(Mc.world.fluid_level(b), 8, "对角双源 → B 升级为源")
	assert_eq(Mc.world.fluid_level(c), 8, "对角双源 → C 升级为源")
	assert_eq(Mc.world.fluid_level(a), 8, "A 保持源")
	assert_eq(Mc.world.fluid_level(d), 8, "D 保持源")
	assert_true(Mc.world.edit(a, McBlockState.new(), &"player_break"))
	await _ticks(12)
	assert_eq(Mc.world.fluid_level(a), 8, "挖掉 1 源 → 邻源回灌仍满源")
	assert_eq(Mc.world.fluid_level(b), 8, "B 仍满源")
	assert_eq(Mc.world.fluid_level(c), 8, "C 仍满源")
	assert_eq(Mc.world.fluid_level(d), 8, "D 仍满源")

func test_covered_source_decays_to_air() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	assert_true(_place_water(SRC))
	await _ticks(40)
	assert_eq(Mc.world.fluid_level(SRC + Vector3i(7, 0, 0)), 1, "前置：已铺开至 7 格")
	assert_true(Mc.world.edit(SRC, Mc.blocks.state(STONE), &"pack"))
	var clear := false
	for r in range(20):
		await _ticks(5)
		clear = _area_dry()
		if clear:
			break
	assert_true(clear, "断源后流动水全部消退为空气")
	assert_eq(Mc.world.get_block(SRC).def_id, STONE, "源格已被石头覆盖")

func test_water_washes_torch_into_item_drop() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	assert_true(Mc.world.edit(TORCH_POS, Mc.blocks.state(TORCH), &"generation"))
	assert_true(_place_water(SRC))
	await _ticks(8)
	assert_eq(Mc.world.fluid_level(TORCH_POS), 7, "火把格被水替换（level 7）")
	assert_eq(_torch_items().size(), 1, "场景生成 1 个 mc:item 掉落物")
	if _torch_items().size() == 1:
		var s: Dictionary = _torch_items()[0].data.get("stack", {})
		assert_eq(StringName(String(s.get("item_id", ""))), TORCH, "掉落物为 minecraft:torch")

func test_water_touches_lava_source_makes_obsidian() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	var lava_a := Vector3i(7, PLANE, 4)
	assert_true(Mc.world.edit(lava_a, Mc.blocks.state(LAVA), &"pack"))
	assert_true(_place_water(SRC))
	await _ticks(40)
	assert_eq(Mc.world.get_block(lava_a).def_id, OBSIDIAN, "水流接触岩浆源 → 黑曜石")
	assert_eq(Mc.world.fluid_level(Vector3i(6, PLANE, 4)), 6, "水前锋停在岩浆旁（6）")

func test_water_touches_flowing_lava_makes_cobblestone() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	for x in range(3, 10):
		assert_true(Mc.world.edit(Vector3i(x, PLANE, 3), Mc.blocks.state(STONE), &"generation"))
		assert_true(Mc.world.edit(Vector3i(x, PLANE, 5), Mc.blocks.state(STONE), &"generation"))
	assert_true(Mc.world.edit(Vector3i(3, PLANE, 4), Mc.blocks.state(STONE), &"generation"))
	assert_true(Mc.world.edit(Vector3i(9, PLANE, 4), Mc.blocks.state(STONE), &"generation"))
	var lava_b := Vector3i(8, PLANE, 4)
	assert_true(Mc.world.edit(lava_b, Mc.blocks.state(LAVA), &"pack"))
	await _ticks(130)
	assert_eq(Mc.world.fluid_level(Vector3i(7, PLANE, 4)), 6, "岩浆前锋 6")
	assert_eq(Mc.world.fluid_level(Vector3i(6, PLANE, 4)), 4, "岩浆前锋 4")
	assert_eq(Mc.world.fluid_level(Vector3i(5, PLANE, 4)), 2, "岩浆前锋 2（2 ≤ drop 停扩）")
	assert_true(_place_water(SRC))
	await _ticks(20)
	assert_eq(Mc.world.get_block(Vector3i(5, PLANE, 4)).def_id, COBBLE, "水流接触流动岩浆（level 2）→ 圆石")
	assert_eq(Mc.world.get_block(lava_b).def_id, LAVA, "岩浆源保持")
	assert_eq(Mc.world.fluid_level(SRC), 8, "水源保持")

func test_lava_falling_into_water_makes_stone() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	for x in range(2, 7):
		for z in range(2, 7):
			var border := x == 2 or x == 6 or z == 2 or z == 6
			var id := STONE if border else WATER
			assert_true(Mc.world.edit(Vector3i(x, PLANE, z), Mc.blocks.state(id), &"generation"))
	assert_true(Mc.world.edit(Vector3i(4, PLANE + 1, 4), Mc.blocks.state(LAVA), &"pack"))
	await _ticks(12)
	assert_eq(Mc.world.get_block(Vector3i(4, PLANE, 4)).def_id, STONE, "岩浆落入水上 → 石头")
	assert_eq(Mc.world.get_block(Vector3i(4, PLANE + 1, 4)).def_id, LAVA, "上方岩浆保持")
	assert_eq(Mc.world.fluid_level(Vector3i(3, PLANE, 4)), 8, "邻格池水仍为源")

func test_flow_vector_points_away_from_source() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_setup_cols()
	_fill_ground(11)
	assert_true(_place_water(SRC))
	assert_true(_place_water(SRC + Vector3i(1, 0, 0), 7))
	var v := FluidScript.flow_vector(SRC + Vector3i(1, 0, 0))
	assert_almost_eq(v.x, 0.014, 0.0001, "推力指向远离源的 +X")
	assert_almost_eq(v.y, 0.0, 0.0001, "无竖直分量")
	assert_almost_eq(v.z, 0.0, 0.0001, "无侧向分量")
	var q := Vector3i(7, PLANE, 7)
	for p: Vector3i in [q, q + Vector3i(1, 0, 0), q + Vector3i(0, 0, 1), q + Vector3i(1, 0, 1)]:
		assert_true(_place_water(p))
	assert_eq(FluidScript.flow_vector(q), Vector3.ZERO, "全源水池推力为零")

func test_zero_pack_fluid_is_silent() -> void:
	_setup_cols()
	assert_false(Mc.blocks.has(WATER), "零包：水未注册")
	var raw := McBlockState.new()
	raw.def_id = WATER
	assert_true(Mc.world.edit(SRC, raw, &"pack"), "放置自定义流体态")
	await _ticks(20)
	assert_eq(Mc.world.get_block(SRC).def_id, WATER, "零包静默：格子不扩散不消退")
	assert_eq(Mc.world.fluid_level(SRC), -1, "无 def → level -1")
	assert_true(Mc.world.get_block(SRC + Vector3i(1, 0, 0)).is_air(), "邻格仍空气")
