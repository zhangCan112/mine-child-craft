extends GutTest

const _Portal := preload("res://mc_engine/internal/portal_engine.gd")
const _PortalRuntime := preload("res://mc_engine/internal/portal_runtime.gd")
const _Adv := preload("res://mc_engine/internal/advancements_stats.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")
const _CustomMesher := preload("res://mc_engine/internal/custom_mesher.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _GenNether := preload("res://packs/vanilla/gen/nether_terrain.gd")
const _GenEnd := preload("res://packs/vanilla/gen/end_terrain.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const PORTAL := &"minecraft:nether_portal"
const END_PORTAL := &"minecraft:end_portal"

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

func _mid(pos: Vector3i) -> Vector3:
	return Vector3(pos) + Vector3(0.5, 0, 0.5)

func _ignite_at(p: McPlayer, frame_pos: Vector3i, normal: Vector3) -> bool:
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.block_pos = frame_pos
	hit.block = Mc.world.get_block(frame_pos)
	hit.normal = normal
	hit.position = _mid(frame_pos) + Vector3(0, 0.5, 0)
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:flint_and_steel", 1))
	return _PortalRuntime.try_ignite(p, hit)

func test_flint_ignites_portal_and_broken_frame_cascades() -> void:
	Mc.world._begin(SEED)
	for c in [Vector2i(0, 0), Vector2i(1, 0)]:
		_empty_chunk(c.x, c.y)
	var inner := _build_frame_x(9, 64, 4, 5, 0)
	var p := FX.make_player(self, Vector3(8.5, 66, 3.5))
	assert_false(_ignite_at(p, Vector3i(9, 65, 0), Vector3(-1, 0, 0)),
		"点框外侧：外侧空气不成帧，不点火")
	assert_true(_ignite_at(p, Vector3i(9, 65, 0), Vector3(1, 0, 0)), "打火石点框内侧：成帧点火")
	Mc.clock._tick()
	for x in range(10, 12):
		for y in range(65, 68):
			var st := Mc.world.get_block(Vector3i(x, y, 0))
			assert_eq(st.def_id, PORTAL, "框内 %d,%d 填下界传送门" % [x, y])
			assert_eq(str(st.get_prop(&"axis")), "x", "传送门轴向 x")
	var portal_state := Mc.world.get_block(inner)
	assert_false(_BlockShapes.boxes_for(portal_state).is_empty(), "decal：传送门可被射线选中")
	var col = Mc.world._column_at(Vector2i(0, 0))
	var sec = col.section_at(_Topo.section_of(65))
	assert_true(_CustomMesher.sub_collision_boxes(sec).is_empty(), "decal：含传送门的区段无子碰撞盒")
	var zero := func(_n: StringName, d: Variant) -> Variant:
		return d
	var zh := Mc.hooks.set_hook(&"rule", zero, -1)
	assert_false(_PortalRuntime.try_ignite(p, McRayHit.new()), "零包规则：无点火物与门方块，不点火")
	Mc.hooks.reset(zh)
	Mc.world.edit(Vector3i(9, 68, 0), McBlockState.new())
	Mc.clock._tick()
	Mc.clock._tick()
	assert_eq(Mc.world.get_block(inner).def_id, PORTAL, "拆掉角块：传送门保留")
	Mc.world.edit(Vector3i(10, 68, 0), McBlockState.new())
	for i in range(12):
		Mc.clock._tick()
	for x in range(10, 12):
		for y in range(65, 68):
			assert_true(Mc.world.get_block(Vector3i(x, y, 0)).is_air(),
				"拆掉上边框：门块级联消失 %d,%d" % [x, y])
	assert_eq(Mc.world.get_block(Vector3i(11, 64, 0)).def_id, &"minecraft:obsidian", "余下框块不受影响")

func test_creative_portal_ignite_wears_no_durability() -> void:
	Mc.world._begin(SEED)
	for c in [Vector2i(0, 0), Vector2i(1, 0)]:
		_empty_chunk(c.x, c.y)
	_build_frame_x(9, 64, 4, 5, 0)
	var p := FX.make_player(self, Vector3(8.5, 66, 3.5))
	Mc.events.emit(&"mc:set_gamemode", [p, &"creative"])
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:flint_and_steel", 1))
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.block_pos = Vector3i(9, 65, 0)
	hit.block = Mc.world.get_block(hit.block_pos)
	hit.normal = Vector3(1, 0, 0)
	hit.position = _mid(hit.block_pos) + Vector3(0, 0.5, 0)
	assert_true(p._try_use(hit), "打火石点框内侧：点火消费本次使用")
	assert_eq(Mc.world.get_block(Vector3i(10, 65, 0)).def_id, PORTAL, "框内填下界传送门")
	assert_eq(int(p.inventory.get_slot(p.selected_slot).data.get("damage", 0)), 0,
		"创造模式点火不磨损打火石")

func test_ender_eye_hook_fills_end_portal() -> void:
	Mc.world._begin(SEED)
	_empty_chunk(0, 0)
	var p := FX.make_player(self, Vector3(8.5, 72, 8.5))
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:ender_eye", 12))
	var use_cb := Mc.hooks.get_hook(&"use_block")
	assert_true(use_cb.is_valid(), "use_block 钩子在位")
	var center := Vector3i(8, 70, 8)
	var frame := Mc.blocks.state(&"minecraft:end_portal_frame")
	var used := 0
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			var on_x: bool = absi(dx) == 2
			var on_z: bool = absi(dz) == 2
			if on_x == on_z:
				continue
			var fp := center + Vector3i(dx, 0, dz)
			Mc.world.edit(fp, frame)
			used += 1
			assert_true(bool(use_cb.call(fp, Mc.world.get_block(fp), p,
				p.inventory.get_slot(p.selected_slot))), "第 %d 颗末影之眼嵌入 %s" % [used, str(fp)])
			assert_eq(Mc.world.get_block(fp).get_prop(&"eye"), true, "框块 eye 属性翻真")
	Mc.clock._tick()
	Mc.clock._tick()
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			assert_eq(Mc.world.get_block(center + Vector3i(dx, 0, dz)).def_id, END_PORTAL,
				"12 眼齐全：3×3 末地门生成 %d,%d" % [dx, dz])
	assert_eq(p.inventory.count_of(&"minecraft:ender_eye"), 0, "末影之眼全部消耗")
	assert_eq(Mc.world.get_block(center).get_prop(&"eye"), null, "末地门方块无 eye 属性")

func _reload_real_pack() -> void:
	Mc.packs.unload(&"vanilla")
	assert_true(Mc.packs.load("res://packs/vanilla"), "重载 vanilla（真实生成器）")

func _wait_until(cond: Callable, max_frames: int) -> bool:
	for i in range(max_frames):
		if bool(cond.call()):
			return true
		await get_tree().process_frame
	return bool(cond.call())

func _build_surface_portal(p: McPlayer) -> Vector3i:
	var feet := _Topo.floor_pos(p.global_position)
	var y0 := feet.y - 1
	var bx := feet.x + 2
	var bz := feet.z
	var obs := Mc.blocks.state(&"minecraft:obsidian")
	for x in range(bx, bx + 4):
		for y in range(y0, y0 + 5):
			var edge: bool = x == bx or x == bx + 3 or y == y0 or y == y0 + 4
			Mc.world.edit(Vector3i(x, y, bz), obs if edge else McBlockState.new())
	for x in range(bx + 1, bx + 3):
		for dz: int in [-1, 1]:
			for y in range(y0 + 1, y0 + 4):
				Mc.world.edit(Vector3i(x, y, bz + dz), McBlockState.new())
	return Vector3i(bx, y0, bz)

func test_walk_in_portal_travels_to_nether_builds_return_and_survives_save_load() -> void:
	_reload_real_pack()
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0})
	var ok: bool = await Mc.game.start_world({"seed": 3, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var p: McPlayer = Mc.game.player
	var frame := _build_surface_portal(p)
	var inner := Vector3i(frame.x + 1, frame.y + 1, frame.z)
	assert_true(_ignite_at(p, Vector3i(frame.x, frame.y + 1, frame.z), Vector3(1, 0, 0)),
		"打火石点燃地表门框")
	await FX.push_ticks(self, 2)
	assert_eq(Mc.world.get_block(inner).def_id, PORTAL, "门内生成下界传送门方块")
	assert_false(_Adv.has_advancement(&"enter_nether"), "穿梭前入下界进度未解锁")
	var rt = Mc.world._portal
	p.global_position = _mid(inner)
	for i in range(30):
		rt.process_tick()
	assert_eq(Mc.world.current_layer(), &"overworld", "停留不足 portal_stay_ticks 不穿梭")
	assert_eq(rt.stay_ticks(), 30, "停留计数累计")
	for i in range(30):
		rt.process_tick()
	assert_true(rt.is_busy(), "停留满 60 刻：穿梭开始")
	assert_eq(Mc.world.current_layer(), &"nether", "当刻已切到下界层")
	var arrived: bool = await _wait_until(func() -> bool:
		return not rt.is_busy(), 1800)
	assert_true(arrived, "下界目的地就绪，穿梭流程结束")
	assert_eq(Mc.world.current_layer(), &"nether", "踩门后活动层 = nether")
	assert_true(_Adv.has_advancement(&"enter_nether"), "入下界进度解锁")
	var mapped := _Portal.map_nether_pos(_mid(inner), &"overworld", &"nether")
	assert_almost_eq(p.global_position.x, mapped.x, 16.5, "落点在 8:1 映射点附近 x")
	assert_almost_eq(p.global_position.z, mapped.z, 16.5, "落点在 8:1 映射点附近 z")
	var feet := _Topo.floor_pos(p.global_position)
	assert_eq(Mc.world.get_block(feet).def_id, PORTAL, "玩家落在自动搭建的返回门内")
	assert_eq(Mc.world.get_block(feet + Vector3i(0, 1, 0)).def_id, PORTAL, "返回门高于一格")
	assert_eq(Mc.world.get_block(feet + Vector3i(0, -1, 0)).def_id, &"minecraft:obsidian", "返回门底框黑曜石")
	assert_true(Mc.world.get_block(feet + Vector3i(1, 0, 0)).def_id == PORTAL
		or Mc.world.get_block(feet + Vector3i(-1, 0, 0)).def_id == PORTAL, "返回门宽两格")
	assert_true(rt.in_cooldown(), "抵达后进入冷却")
	var stand := p.global_position
	assert_true(await Mc.save.save(SLOT), "下界活动时存档")
	assert_true(await Mc.game.end_world(false), "end_world")
	assert_true(await Mc.game.start_world({"seed": 3, "save_slot": SLOT, "view_radius": 2,
		"ready_radius": 1}), "读档开局")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	assert_eq(Mc.world.current_layer(), &"nether", "读档后活动层 = nether")
	p = Mc.game.player
	assert_almost_eq(p.global_position.x, stand.x, 0.01, "玩家 x 随存档恢复")
	assert_almost_eq(p.global_position.z, stand.z, 0.01, "玩家 z 随存档恢复")
	assert_eq(Mc.world.get_block(_Topo.floor_pos(p.global_position)).def_id, PORTAL,
		"返回门方块随下界列存读档恢复")
	rt = Mc.world._portal
	for i in range(60):
		rt.process_tick()
	assert_true(rt.is_busy(), "读档后踩返回门：穿梭开始")
	assert_eq(Mc.world.current_layer(), &"overworld", "返回门通向主世界")
	arrived = await _wait_until(func() -> bool:
		return not rt.is_busy(), 1800)
	assert_true(arrived, "主世界返回流程结束")
	assert_eq(Mc.world.current_layer(), &"overworld", "踩返回门回到主世界")
	assert_almost_eq(p.global_position.x, float(inner.x) + 1.0, 1.01, "回到主世界原传送门 x")
	assert_almost_eq(p.global_position.z, float(inner.z) + 0.5, 0.01, "回到主世界原传送门 z")
	assert_eq(Mc.world.get_block(_Topo.floor_pos(p.global_position)).def_id, PORTAL,
		"主世界原传送门从非活跃层恢复且复用（不另建门）")
	assert_eq(Mc.world.get_block(Vector3i(frame.x + 1, frame.y + 4, frame.z)).def_id,
		&"minecraft:obsidian", "主世界原门框完好在原位")
	assert_eq(Mc.world.get_block(Vector3i(frame.x, frame.y + 2, frame.z)).def_id,
		&"minecraft:obsidian", "主世界原门框左立柱在原位")
	Mc.hooks.reset(h)

func test_portal_travel_holds_player_until_destination_ready() -> void:
	_reload_real_pack()
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0})
	var ok: bool = await Mc.game.start_world({"seed": 3, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	var p: McPlayer = Mc.game.player
	var frame := _build_surface_portal(p)
	var inner := Vector3i(frame.x + 1, frame.y + 1, frame.z)
	assert_true(_ignite_at(p, Vector3i(frame.x, frame.y + 1, frame.z), Vector3(1, 0, 0)),
		"打火石点燃地表门框")
	await FX.push_ticks(self, 2)
	assert_eq(Mc.world.get_block(inner).def_id, PORTAL, "门内生成下界传送门方块")
	var rt = Mc.world._portal
	p.global_position = _mid(inner)
	for i in range(60):
		rt.process_tick()
	assert_true(rt.is_busy(), "踩门满 60 刻：穿梭开始")
	assert_eq(Mc.world.current_layer(), &"nether", "当刻已切到下界层")
	var entry_y: float = _mid(inner).y
	var lowest: float = p.global_position.y
	var frames := 0
	while rt.is_busy() and frames < 1800:
		await get_tree().physics_frame
		frames += 1
		lowest = minf(lowest, p.global_position.y)
	assert_gt(frames, 0, "前置：下界目的区块要等一会儿才生成（实测 %d 帧）" % frames)
	assert_gt(lowest, entry_y - 0.3, "穿梭等待期间玩家原地等待、不往下掉（最低 %f）" % lowest)
	assert_false(rt.is_busy(), "下界目的地就绪，穿梭流程结束")
	var feet := _Topo.floor_pos(p.global_position)
	assert_eq(Mc.world.get_block(feet).def_id, PORTAL, "玩家落在自动搭建的返回门内")
	for i in range(30):
		await get_tree().physics_frame
	assert_true(p.is_on_floor(), "抵达后站在门里，不再下坠")
	assert_almost_eq(p.health, 20.0, 0.001, "穿梭没吃掉落 / 虚空伤害")
	Mc.hooks.reset(h)

func test_end_portal_travel_to_end_and_back_to_spawn() -> void:
	_reload_real_pack()
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0,
		"bosses": {}})
	var ok: bool = await Mc.game.start_world({"seed": 5, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var p: McPlayer = Mc.game.player
	var spawn := Mc.world.spawn_point
	var feet := _Topo.floor_pos(p.global_position)
	var center := Vector3i(feet.x + 3, feet.y, feet.z + 3)
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:ender_eye", 12))
	var use_cb := Mc.hooks.get_hook(&"use_block")
	var frame := Mc.blocks.state(&"minecraft:end_portal_frame")
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			var on_x: bool = absi(dx) == 2
			var on_z: bool = absi(dz) == 2
			var fp := center + Vector3i(dx, 0, dz)
			if on_x == on_z:
				Mc.world.edit(fp, McBlockState.new())
				continue
			Mc.world.edit(fp, frame)
			assert_true(bool(use_cb.call(fp, Mc.world.get_block(fp), p,
				p.inventory.get_slot(p.selected_slot))), "末影之眼嵌入 %s" % str(fp))
	await FX.push_ticks(self, 2)
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			assert_eq(Mc.world.get_block(center + Vector3i(dx, 0, dz)).def_id, END_PORTAL,
				"实机世界：12 眼齐全生成 3×3 末地门 %d,%d" % [dx, dz])
	assert_eq(p.inventory.count_of(&"minecraft:ender_eye"), 0, "末影之眼全部消耗")
	var rt = Mc.world._portal
	p.global_position = _mid(center) + Vector3(0, 0.5, 0)
	rt.process_tick()
	assert_true(rt.is_busy(), "踩入末地门立即穿梭")
	assert_eq(Mc.world.current_layer(), &"the_end", "活动层 = the_end")
	var arrived: bool = await _wait_until(func() -> bool:
		return not rt.is_busy(), 1800)
	assert_true(arrived, "末地主岛就绪，穿梭流程结束")
	var ef := _Topo.floor_pos(p.global_position)
	assert_true(absi(ef.x - 8) <= 1 and absi(ef.z - 8) <= 1, "落点在 end_entry 附近 %s" % str(ef))
	assert_eq(Mc.world.get_block(ef + Vector3i(0, -1, 0)).def_id, &"minecraft:end_stone",
		"落在末地主岛末地石上")
	assert_true(Mc.world.get_block(ef).is_air(), "落点上方两格净空")
	assert_true(Mc.world.get_block(ef + Vector3i(0, 1, 0)).is_air(), "落点上方净空")
	Mc.world.edit(ef, Mc.blocks.state(END_PORTAL))
	for i in range(80 + 1):
		rt.process_tick()
	assert_eq(Mc.world.current_layer(), &"overworld", "末地里踩末地门回到主世界")
	arrived = await _wait_until(func() -> bool:
		return not rt.is_busy(), 1800)
	assert_true(arrived, "回主世界流程结束")
	assert_lt(p.global_position.distance_to(spawn), 3.0, "回到世界出生点 %s" % str(spawn))
	assert_eq(Mc.world.get_block(_Topo.floor_pos(p.global_position) + Vector3i(0, -1, 0)).def_id,
		Mc.world.get_block(_Topo.floor_pos(spawn) + Vector3i(0, -1, 0)).def_id, "出生点地面一致")
	Mc.hooks.reset(h)
