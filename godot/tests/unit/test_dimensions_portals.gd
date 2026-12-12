extends GutTest

const _Portal := preload("res://mc_engine/internal/portal_engine.gd")
const _GenNether := preload("res://packs/vanilla/gen/nether_terrain.gd")
const _GenEnd := preload("res://packs/vanilla/gen/end_terrain.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const SEED: int = 7
const SLOT: int = 3

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包（规则 + 方块注册）")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _empty_chunk(cx: int, cz: int) -> void:
	var col = Mc.world._gen_chunk(cx, cz)
	assert_not_null(col, "空列 %s,%s 已生成" % [cx, cz])

func test_layer_switch_isolation_and_save() -> void:
	Mc.world._begin(SEED)
	var gold_pos := Vector3i(8, 72, 8)
	var obs_pos := Vector3i(5, 40, 5)
	_empty_chunk(0, 0)
	assert_true(Mc.world.edit(gold_pos, Mc.blocks.state(&"minecraft:gold_block")),
		"主世界放金块")
	var seen: Array = []
	Mc.events.on(&"layer_changed", func(prev: StringName, id: StringName) -> void:
		seen.append([prev, id]))
	assert_true(Mc.world.switch_layer(&"nether"), "switch_layer(nether) 真")
	assert_eq(Mc.world.current_layer(), &"nether", "当前层 = nether")
	assert_eq(seen, [[&"overworld", &"nether"]], "layer_changed(prev, id) 事件")
	assert_true(Mc.world.get_block(gold_pos).is_air(), "主世界金块不随层带入下界")
	_empty_chunk(0, 0)
	assert_true(Mc.world.edit(obs_pos, Mc.blocks.state(&"minecraft:obsidian")),
		"下界放黑曜石")
	assert_true(Mc.world.switch_layer(&"overworld"), "switch_layer(overworld) 真")
	assert_eq(seen.size(), 2, "第二次 layer_changed")
	assert_eq(Mc.world.get_block(gold_pos).def_id, &"minecraft:gold_block", "切回后金块完好")
	assert_true(Mc.world.get_block(obs_pos).is_air(), "下界黑曜石不出现在主世界")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "save(slot) 真")
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "load(slot) 真")
	assert_eq(Mc.world.current_layer(), &"overworld", "载入后活动层 = overworld")
	assert_eq(Mc.world.get_block(gold_pos).def_id, &"minecraft:gold_block", "主世界金块恢复")
	assert_true(Mc.world.switch_layer(&"nether"), "载入后切下界")
	assert_eq(Mc.world.get_block(obs_pos).def_id, &"minecraft:obsidian", "下界黑曜石恢复")
	var p := McPlayer.new()
	add_child_autofree(p)
	assert_true(_Portal.travel(p, &"overworld", Vector3(1, 2, 3)), "travel 真并切层")
	assert_eq(Mc.world.current_layer(), &"overworld", "travel 已切回主世界")
	assert_eq(p.global_position, Vector3(1, 2, 3), "travel 已传送")
	assert_false(_Portal.travel(p, &"", Vector3.ZERO), "空层名 travel 假")
	assert_eq(Mc.world.current_layer(), &"overworld", "travel 失败不动层")

func _fill_box(min_p: Vector3i, max_p: Vector3i, st: McBlockState) -> void:
	for x in range(min_p.x, max_p.x + 1):
		for y in range(min_p.y, max_p.y + 1):
			for z in range(min_p.z, max_p.z + 1):
				Mc.world.edit(Vector3i(x, y, z), st)

func _build_frame_x(x0: int, y0: int, w: int, h: int, z: int) -> Vector3i:
	var obs := Mc.blocks.state(&"minecraft:obsidian")
	_fill_box(Vector3i(x0, y0, z), Vector3i(x0 + w - 1, y0 + h - 1, z), obs)
	_fill_box(Vector3i(x0 + 1, y0 + 1, z), Vector3i(x0 + w - 2, y0 + h - 2, z),
		McBlockState.new())
	return Vector3i(x0 + 1, y0 + 1, z)

func _build_frame_z(x: int, y0: int, z0: int, w: int, h: int) -> Vector3i:
	var obs := Mc.blocks.state(&"minecraft:obsidian")
	_fill_box(Vector3i(x, y0, z0), Vector3i(x, y0 + h - 1, z0 + w - 1), obs)
	_fill_box(Vector3i(x, y0 + 1, z0 + 1), Vector3i(x, y0 + h - 2, z0 + w - 2),
		McBlockState.new())
	return Vector3i(x, y0 + 1, z0 + 1)

func test_nether_frame_detect_and_mapping() -> void:
	Mc.world._begin(SEED)
	for c in [Vector2i(0, 0), Vector2i(2, 0), Vector2i(1, 1), Vector2i(3, 3)]:
		_empty_chunk(c.x, c.y)
	var inner4 := _build_frame_x(9, 64, 4, 5, 0)
	var r1: Dictionary = _Portal.detect_nether_frame(inner4, &"x")
	assert_true(bool(r1.get("ok", false)), "4×5 黑曜石框检测通过")
	assert_eq(int(r1.get("width", 0)), 4, "框宽 = 4")
	assert_eq(int(r1.get("height", 0)), 5, "框高 = 5")
	assert_eq(r1.get("min", Vector3i.ZERO), Vector3i(9, 64, 0), "min = 框外沿")
	assert_eq(r1.get("max", Vector3i.ZERO), Vector3i(12, 68, 0), "max = 框外沿")
	assert_eq(r1.get("axis", &""), &"x", "axis 透传")
	var inner6 := _build_frame_z(30, 64, 20, 6, 7)
	var r2: Dictionary = _Portal.detect_nether_frame(inner6, &"z")
	assert_true(bool(r2.get("ok", false)), "6×7 黑曜石框检测通过（z 轴）")
	assert_eq(int(r2.get("width", 0)), 6, "z 轴框宽 = 6")
	assert_eq(int(r2.get("height", 0)), 7, "z 轴框高 = 7")
	assert_eq(r2.get("min", Vector3i.ZERO), Vector3i(30, 64, 20), "z 轴 min")
	assert_eq(r2.get("max", Vector3i.ZERO), Vector3i(30, 70, 25), "z 轴 max")
	Mc.world.edit(Vector3i(10, 68, 0), McBlockState.new())
	var r3: Dictionary = _Portal.detect_nether_frame(inner4, &"x")
	assert_false(bool(r3.get("ok", true)), "缺 1 边块拒绝")
	var inner3 := _build_frame_x(40, 64, 3, 4, 0)
	var r4: Dictionary = _Portal.detect_nether_frame(inner3, &"x")
	assert_false(bool(r4.get("ok", true)), "3×4 框低于下限拒绝")
	assert_eq(_Portal.map_nether_pos(Vector3(80, 64, -160), &"overworld", &"nether"),
		Vector3(10, 64, -20), "主世界 → 下界 8:1")
	assert_eq(_Portal.map_nether_pos(Vector3(10, 64, -20), &"nether", &"overworld"),
		Vector3(80, 64, -160), "下界 → 主世界 1:8 精确往返")
	assert_eq(_Portal.map_nether_pos(Vector3(64, 70, 16), &"overworld", &"the_end"),
		Vector3(64, 70, 16), "非下界方向原样返回")
	var zero_rules := func(_n: StringName, d: Variant) -> Variant:
		return d
	var h := Mc.hooks.set_hook(&"rule", zero_rules, -1)
	assert_false(bool(_Portal.detect_nether_frame(inner6, &"z").get("ok", true)),
		"零包规则尺寸缺省 → 拒绝")
	assert_eq(_Portal.map_nether_pos(Vector3(80, 64, -160), &"overworld", &"nether"),
		Vector3(80, 64, -160), "scale <= 0 原样返回")
	Mc.hooks.reset(h)

func test_end_portal_ready() -> void:
	Mc.world._begin(SEED)
	_empty_chunk(3, 3)
	var center := Vector3i(60, 70, 60)
	var filler := Mc.blocks.state(&"minecraft:stone")
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			var on_x: bool = absi(dx) == 2
			var on_z: bool = absi(dz) == 2
			if on_x == on_z:
				continue
			var p := center + Vector3i(dx, 0, dz)
			Mc.world.edit(p, filler)
			Mc.world.set_block_data(p, {"eye": true})
	assert_true(_Portal.is_end_portal_ready(center), "12 眼齐全激活")
	Mc.world.set_block_data(center + Vector3i(2, 0, 0), {})
	assert_false(_Portal.is_end_portal_ready(center), "缺 1 眼返回 false")
	Mc.world.set_block_data(center + Vector3i(2, 0, 0), {"eye": true})
	Mc.world.edit(center + Vector3i(0, 0, -2), McBlockState.new())
	assert_false(_Portal.is_end_portal_ready(center), "框块缺失返回 false")

func test_nether_end_terrain_and_overworld_zero_write() -> void:
	Mc.world._begin(SEED)
	Mc.world._begin_pack(&"m7_dimensions")
	Mc.world.register_generator(_GenNether.new())
	Mc.world.register_generator(_GenEnd.new())
	Mc.world._end_pack()
	var fill_id := &"minecraft:netherrack"
	if not Mc.blocks.has(&"minecraft:netherrack"):
		fill_id = &"minecraft:stone"
	assert_true(Mc.world.switch_layer(&"nether"), "切下界")
	var col_n = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_n, "下界列已生成")
	assert_eq(Mc.world.get_block(Vector3i(8, 0, 8)).def_id, &"minecraft:bedrock", "下界底基岩")
	assert_eq(Mc.world.get_block(Vector3i(8, 127, 8)).def_id, &"minecraft:bedrock", "下界顶基岩")
	for y in range(28, 32):
		assert_eq(Mc.world.get_block(Vector3i(8, y, 8)).def_id, &"minecraft:lava",
			"熔岩海 y=%d" % y)
	var lava_n: int = 0
	var air_n: int = 0
	for lx in range(16):
		for lz in range(16):
			for y in range(28, 32):
				if Mc.world.get_block(Vector3i(lx, y, lz)).def_id == &"minecraft:lava":
					lava_n += 1
			for y in range(32, 121):
				if Mc.world.get_block(Vector3i(lx, y, lz)).is_air():
					air_n += 1
	assert_eq(lava_n, 16 * 16 * 4, "熔岩海整层铺满")
	assert_gt(air_n, 0, "3D 噪声洞腔出现（空气 %d 格）" % air_n)
	var solid_n: int = 0
	for y in range(32, 121):
		if Mc.world.get_block(Vector3i(8, y, 8)).def_id == fill_id:
			solid_n += 1
	assert_gt(solid_n, 0, "洞腔实心 = 地狱岩/回落石头（%d 格）" % solid_n)
	assert_true(Mc.world.switch_layer(&"the_end"), "切末地")
	var island_id := &"minecraft:end_stone"
	if not Mc.blocks.has(&"minecraft:end_stone"):
		island_id = &"minecraft:sandstone"
	var col_e = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_e, "末地原点列已生成")
	assert_eq(Mc.world.get_block(Vector3i(8, 60, 8)).def_id, island_id, "原点列主岛末地石")
	assert_true(Mc.world.get_block(Vector3i(8, 40, 8)).is_air(), "主岛下方悬空")
	assert_true(Mc.world.get_block(Vector3i(8, 90, 8)).is_air(), "原点列上方无柱")
	var col_p = Mc.world._gen_chunk(2, 0)
	assert_not_null(col_p, "黑曜石柱所在列已生成")
	assert_eq(Mc.world.get_block(Vector3i(36, 64, 0)).def_id, &"minecraft:obsidian", "柱身穿过主岛")
	assert_true(Mc.world.get_block(Vector3i(36, 40, 0)).is_air(), "柱下悬空")
	var obs_top := -1
	for y in range(65, 96):
		if Mc.world.get_block(Vector3i(36, y, 0)).def_id == &"minecraft:obsidian":
			obs_top = y
	assert_gt(obs_top, 64, "柱顶高出主岛（y=%d）" % obs_top)
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	_empty_chunk(4, 4)
	var col_o = Mc.world._column_at(Vector2i(4, 4))
	var max_h := 0
	for hv: int in col_o.heightmap:
		if hv > max_h:
			max_h = hv
	assert_eq(max_h, 0,
		"overworld 两个生成器零写入（高度图全 0）")
