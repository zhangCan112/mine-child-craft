extends GutTest

const VANILLA := "res://packs/vanilla"
const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _XpUtil := preload("res://mc_engine/internal/xp_util.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _FarmingBed := preload("res://mc_engine/internal/farming_bed.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _FollowOwner := preload("res://packs/vanilla/goals/follow_owner.gd")
const _XpScene := preload("res://mc_engine/public/hud/xp_base.tscn")

const SLOT: int = 17
const FAST_TPS: int = 240

const HASTE := &"minecraft:haste"
const FATIGUE := &"minecraft:mining_fatigue"

func before_each() -> void:
	_WorldReset.reset_all(self, true)

func _after() -> void:
	Engine.physics_ticks_per_second = 60
	for act in [&"mc_use", &"mc_sneak"]:
		Input.action_release(act)
	Mc.events.off_all(self)
	Mc.save.delete(SLOT)
	_WorldReset.reset_all(self, true)
	Mc.world._rollback(&"gen_fixture")
	Mc.blocks._rollback(&"probe_lamp")
	_Fixture.rollback()
	for err in get_errors():
		err.handled = true

func _plain_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func _tool(id: StringName) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.count = 1
	return s

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _find_entity(id: StringName) -> McEntity:
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == id:
			return e
	return null

func test_block_light_cross_chunk_z_boundary() -> void:
	_plain_world()
	Mc.packs._loading_id = &"probe_lamp"
	Mc.packs._begin_pack(&"probe_lamp")
	var lamp := McBlockDef.new()
	lamp.id = &"probe:lamp"
	lamp.light_emission = 14
	Mc.blocks.register(lamp)
	Mc.packs._end_pack(&"probe_lamp", true)
	Mc.packs._loading_id = &""
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2})
	assert_true(ok, "start_world 前置")
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var col = Mc.world._column_at(sc)
	var y: int = col.heightmap[8 + 16 * 8] + 2
	assert_gt(y, 15, "夹具世界高度 > 14（旧 bug 的 p.y 分支在此恒假 / 恒真）")
	var north_key := "light:nc:%d,%d" % [sc.x, sc.y - 1]
	var south_key := "light:nc:%d,%d" % [sc.x, sc.y + 1]
	var west_key := "light:nc:%d,%d" % [sc.x - 1, sc.y]
	var east_key := "light:nc:%d,%d" % [sc.x + 1, sc.y]
	var q: Dictionary = Mc.game._scheduler._queued
	assert_true(Mc.world.edit(Vector3i(sc.x * 16 + 8, y, sc.y * 16),
		Mc.blocks.state(&"probe:lamp"), &"player_place"), "区块北缘 lz=0 放灯")
	assert_true(q.has(north_key), "lz=0 → 北邻区块方块光 job 入队（修前 p.y 误当 lz 漏排）")
	assert_false(q.has(south_key), "lz=0 不误刷南邻区块（修前 15 − p.y < 14 恒真）")
	assert_true(q.has(west_key), "lx=8 距西缘 8 < 14 → 西邻区块 job 入队（x 轴口径不变）")
	assert_true(q.has(east_key), "lx=8 距东缘 7 < 14 → 东邻区块 job 入队（x 轴口径不变）")
	Mc.game._scheduler.clear()
	q = Mc.game._scheduler._queued
	assert_true(Mc.world.edit(Vector3i(sc.x * 16 + 8, y, sc.y * 16 + 15),
		Mc.blocks.state(&"probe:lamp"), &"player_place"), "区块南缘 lz=15 放灯")
	assert_true(q.has(south_key), "lz=15 → 南邻区块 job 入队")
	assert_false(q.has(north_key), "lz=15 不刷北邻区块")
	Mc.game._scheduler.clear()
	q = Mc.game._scheduler._queued
	assert_true(Mc.world.edit(Vector3i(sc.x * 16 + 8, y, sc.y * 16 + 7),
		Mc.blocks.state(&"probe:lamp"), &"player_place"), "区块中线 lz=7 放灯")
	assert_true(q.has(north_key), "lz=7 距北缘 7 < 14 → 北邻区块 job 入队")
	assert_true(q.has(south_key), "lz=7 距南缘 8 < 14 → 南邻区块 job 入队")
	Mc.game._scheduler.clear()
	q = Mc.game._scheduler._queued
	assert_true(Mc.world.edit(Vector3i(sc.x * 16 + 15, y, sc.y * 16 + 15),
		Mc.blocks.state(&"probe:lamp"), &"player_place"), "东南角格放灯")
	assert_true(q.has(east_key), "角格 → 东邻区块 job 入队")
	assert_true(q.has(south_key), "角格 → 南邻区块 job 入队")
	assert_true(q.has("light:nc:%d,%d" % [sc.x + 1, sc.y + 1]), "角格 → 对角邻区块 job 入队")
	await Mc.game.end_world(false)
	_after()

func test_load_streams_around_saved_player_pos() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2,
		"save_slot": SLOT, "game_mode": &"creative"})
	assert_true(ok, "前置：创造世界 start_world")
	var p: McPlayer = Mc.game.player
	assert_ne(p, null, "玩家已生成")
	if p == null:
		_after()
		return
	p.set("_flying", true)
	var base := _Topology.floor_pos(Mc.world.spawn_point)
	var col = Mc.world._column_at(Mc.world.chunk_of(base))
	var hm: int = col.heightmap[(base.x & 15) + 16 * (base.z & 15)]
	var bed := Vector3i(base.x + 2, hm, base.z + 2)
	assert_true(Mc.world.edit(bed, Mc.blocks.state(&"minecraft:oak_planks"), &"player_place"),
		"床位落位")
	Mc.world.set_block_data(bed, {"bed_spawn": true})
	Mc.events.emit(&"player_slept", [p, bed])
	assert_true(p.has_meta(&"bed_pos"), "player_slept → 玩家绑定床重生点")
	var far: Vector3 = Mc.world.spawn_point + Vector3(160, 24, 0)
	p.teleport(far)
	Mc.game.set("_has_last_chunk", false)
	assert_true(await Mc.world.ready_at(far), "远端列就绪")
	var saved: Vector3 = p.global_position
	assert_gt(saved.distance_to(Mc.world.spawn_point), 100.0, "前置：玩家远离出生点")
	assert_true(await Mc.game.end_world(true), "end_world 保存")
	ok = await Mc.game.start_world({"save_slot": SLOT, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "读档 start_world")
	var p2: McPlayer = Mc.game.player
	assert_ne(p2, null, "读档玩家已生成")
	if p2 == null:
		_after()
		return
	assert_almost_eq(p2.global_position.x, saved.x, 0.01, "读档后 x = 存档坐标（不再传回出生点）")
	assert_almost_eq(p2.global_position.z, saved.z, 0.01, "读档后 z = 存档坐标")
	assert_gt(p2.global_position.distance_to(Mc.world.spawn_point), 100.0, "读档后仍远离出生点")
	assert_true(Mc.world.is_loaded(Mc.world.chunk_of(_Topology.floor_pos(saved))),
		"玩家所在列已加载")
	assert_eq(StringName(String(p2.get("_game_mode"))), &"creative", "游戏模式随存档恢复")
	assert_true(p2.has_meta(&"bed_pos"), "床重生点随存档恢复")
	assert_eq(p2.get_meta(&"bed_pos") as Vector3i, bed, "床位坐标一致")
	assert_false(Mc.world.has_meta(&"loaded_player_pos"), "启动后清掉读档中心标记")
	_after()

func test_player_save_dict_roundtrip_state() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.put_column()
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	p.add_effect(&"minecraft:speed", 600, 1)
	p.set("_game_mode", &"creative")
	p.set("_flying", true)
	p.set("_fire_ticks", 120)
	p.set("_snow_ticks", 33)
	p.rotation.y = 1.25
	(p.get("_camera") as Camera3D).rotation.x = 0.35
	p.set_meta(&"bed_pos", Vector3i(7, 70, 9))
	Input.action_press(&"mc_sneak")
	p.set("_pose", &"sneak")
	p.set("_pose_applied", &"sneak")
	var d: Dictionary = p._save_dict()
	var back: Variant = JSON.parse_string(JSON.stringify(d))
	assert_true(back is Dictionary, "存档 JSON 往返成功")
	if not (back is Dictionary):
		_after()
		return
	var q := McPlayer.new()
	add_child_autofree(q)
	q._load_dict(back as Dictionary)
	assert_eq(StringName(String(q.get("_game_mode"))), &"creative", "游戏模式恢复 creative")
	assert_true(bool(q.get("_flying")), "创造飞行态恢复")
	var effs: Array[Dictionary] = q.get_effects()
	assert_eq(effs.size(), 1, "状态效果恢复 1 项")
	if effs.size() == 1:
		assert_eq(StringName(String(effs[0].get("id", ""))), &"minecraft:speed", "效果 id")
		assert_eq(int(effs[0].get("amplifier", 0)), 1, "效果等级 II")
		assert_eq(int(effs[0].get("duration", 0)), 600, "效果时长")
	assert_eq(int(q.get("_fire_ticks")), 120, "着火计时恢复")
	assert_eq(int(q.get("_snow_ticks")), 33, "冻伤计时恢复")
	assert_almost_eq(q.rotation.y, 1.25, 0.0001, "视角 yaw 恢复")
	assert_almost_eq(float(q.get("_cam_pitch")), 0.35, 0.0001, "视角 pitch 恢复")
	assert_eq(StringName(String(q.get("_pose_applied"))), &"sneak", "姿态恢复 sneak")
	assert_almost_eq((q.get("_shape") as CollisionShape3D).shape.height, 1.5, 0.0001,
		"sneak 碰撞箱高 1.5")
	assert_true(q.has_meta(&"bed_pos"), "床重生点恢复")
	assert_eq(q.get_meta(&"bed_pos") as Vector3i, Vector3i(7, 70, 9), "床位坐标恢复")
	assert_almost_eq(q.global_position.x, 4.5, 0.01, "坐标恢复 x")
	var legacy := McPlayer.new()
	add_child_autofree(legacy)
	legacy.set("_game_mode", &"survival")
	legacy._load_dict({"health": 11, "pos": [1.0, 2.0, 3.0]})
	assert_eq(StringName(String(legacy.get("_game_mode"))), &"survival", "旧档无 game_mode 键 → 缺省不变")
	assert_eq(legacy.get_effects().size(), 0, "旧档无效果")
	assert_false(legacy.has_meta(&"bed_pos"), "旧档无床")
	assert_eq(legacy.health, 11.0, "旧档基础字段照常恢复")
	_after()

func test_bed_respawn_point() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "前置：start_world")
	var p: McPlayer = Mc.game.player
	assert_ne(p, null, "玩家已生成")
	if p == null:
		_after()
		return
	var sp: Vector3 = Mc.world.spawn_point
	var base := _Topology.floor_pos(sp)
	var bed := Vector3i(base.x + 3, base.y, base.z)
	assert_true(Mc.world.edit(bed, Mc.blocks.state(&"minecraft:oak_planks"), &"player_place"),
		"床位落位")
	Mc.world.set_block_data(bed, {"bed_spawn": true})
	Mc.events.emit(&"player_slept", [p, bed])
	var want := Vector3(bed) + Vector3(0.5, 1.0, 0.5)
	assert_true(p.damage(1000.0, {"kind": &"void"}), "致死")
	p.request_respawn()
	assert_almost_eq(p.global_position.distance_to(want), 0.0, 0.001, "睡过的床 = 重生点")
	assert_false(p.global_position.is_equal_approx(sp), "重生不再是世界出生点")
	assert_true(Mc.world.edit(bed, McBlockState.new(), &"player_break"), "拆床")
	Mc.world._flush_edits()
	assert_true(p.damage(1000.0, {"kind": &"void"}), "再致死")
	p.request_respawn()
	assert_true(p.global_position.is_equal_approx(sp), "床被拆 → 回落世界出生点")
	_after()

func test_entity_persistence_owner_and_heart() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	var p := FX.make_player(self, Vector3(2.5, 0.1, 8.5))
	var villager := Mc.entities.spawn(&"minecraft:villager", Vector3(4.5, 0.1, 4.5), {})
	assert_ne(villager, null, "村民生成")
	if villager == null:
		_after()
		return
	assert_true(Mc.entities._is_persistent(villager), "村民（不自然消失）持久化")
	assert_true(Mc.entities._regenerable(villager), "村民无 persistent 标记 → 属地形可重生成类")
	var golem := Mc.entities.spawn(&"minecraft:iron_golem", Vector3(6.5, 0.1, 4.5), {})
	var cat := Mc.entities.spawn(&"minecraft:cat", Vector3(8.5, 0.1, 4.5), {})
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(10.5, 0.1, 4.5), {})
	for e in [golem, cat, cow]:
		assert_true(Mc.entities._is_persistent(e), "%s 持久化" % String(e.def.id))
	var zombie := Mc.entities.spawn(&"minecraft:zombie", Vector3(12.5, 0.1, 4.5), {})
	assert_false(Mc.entities._is_persistent(zombie), "自然消失的敌对怪不入档")
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(4.5, 0.1, 6.5),
		{"tamed": true, "owner": p, "sitting": false})
	assert_false(Mc.entities._regenerable(wolf), "驯服生物不算可重生成类（必须入档）")
	var ws: Dictionary = Mc.entities._data_to_save(wolf.data)
	assert_eq(ws.get("owner"), "__player__", "主人序列化为玩家标记")
	var rider := Node3D.new()
	add_child(rider)
	wolf.data["rider"] = rider
	ws = Mc.entities._data_to_save(wolf.data)
	assert_false(ws.has("rider"), "普通 Node 引用仍被过滤")
	rider.free()
	var heart := Vector3i(3, 64, 5)
	var creaking := Mc.entities.spawn(&"minecraft:creaking", Vector3(6.5, 0.1, 6.5),
		{"persistent": true, "heart_pos": heart})
	var cs: Dictionary = Mc.entities._data_to_save(creaking.data)
	assert_eq(cs.get("heart_pos"), {"__v3i__": [3, 64, 5]}, "嘎枝心坐标序列化")
	var restored: Dictionary = Mc.entities._restore_data(
		JSON.parse_string(JSON.stringify(cs)))
	assert_true(restored["heart_pos"] is Vector3i, "嘎枝心坐标反序列化为 Vector3i")
	assert_eq(restored["heart_pos"] as Vector3i, heart, "嘎枝心坐标一致")
	var wolf_back: Dictionary = Mc.entities._restore_data(JSON.parse_string(JSON.stringify(ws)))
	assert_eq(wolf_back.get("owner"), p, "主人标记还原为当前玩家")
	var held_player = Mc.game.player
	Mc.game.player = null
	var pending := Mc.entities._restore_data({"owner": "__player__"})
	Mc.game.player = held_player
	assert_eq(pending.get("owner"), "__player__", "玩家未就绪时保留标记待补连")
	wolf.data["owner"] = "__player__"
	assert_eq(_FollowOwner.new()._owner(wolf), p, "follow_owner 识别存档主人标记")
	assert_eq(wolf.data["owner"], p, "follow_owner 回写真实主人引用")
	var list: Array = Mc.entities._save_list()
	var ids: Array = []
	for entry in list:
		ids.append(String((entry as Dictionary).get("id", "")))
	for want_id in ["minecraft:villager", "minecraft:iron_golem", "minecraft:cat",
			"minecraft:wolf", "minecraft:creaking"]:
		assert_true(ids.has(want_id), "存档清单含 %s" % want_id)
	assert_false(ids.has("minecraft:zombie"), "存档清单不含僵尸")
	_after()

func test_entities_survive_save_reload() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2,
		"save_slot": SLOT})
	assert_true(ok, "前置：start_world")
	var p: McPlayer = Mc.game.player
	assert_ne(p, null, "玩家已生成")
	if p == null:
		_after()
		return
	var base := _Topology.floor_pos(Mc.world.spawn_point)
	var sc: Vector2i = Mc.world.chunk_of(base)
	var col = Mc.world._column_at(sc)
	var hm: int = col.heightmap[(base.x & 15) + 16 * (base.z & 15)]
	var ground := Vector3(base.x + 1, hm, base.z + 1)
	assert_true(Mc.world.edit(Vector3i(ground.x, hm, ground.z), Mc.blocks.state(&"minecraft:stone"),
		&"player_place"), "改动出生区块（入档路径）")
	var villager := Mc.entities.spawn(&"minecraft:villager", ground + Vector3(0, 1, 0), {})
	assert_ne(villager, null, "村民生成")
	var far_c := Vector2i(sc.x + 1, sc.y)
	var cow := Mc.entities.spawn(&"minecraft:cow",
		Vector3(far_c.x * 16 + 8, hm + 4, far_c.y * 16 + 8), {})
	assert_ne(cow, null, "邻区块生成家畜")
	var wolf := Mc.entities.spawn(&"minecraft:wolf", ground + Vector3(1.5, 1, 0),
		{"tamed": true, "owner": p})
	assert_ne(wolf, null, "驯服狼生成")
	if villager == null or cow == null or wolf == null:
		_after()
		return
	var far_col = Mc.world._column_at(far_c)
	if far_col != null:
		far_col.modified = false
	var parts: Dictionary = Mc.save._split_entities(Mc.entities._save_list(), Mc.world._columns)
	var by_chunk: Dictionary = parts["by_chunk"]
	var loose: Array = parts["loose"]
	var chunk_ids: Array = []
	for entry in (by_chunk.get(sc, []) as Array):
		chunk_ids.append(String((entry as Dictionary).get("id", "")))
	assert_true(chunk_ids.has("minecraft:villager"), "改动区块：村民写进区块档")
	assert_true(chunk_ids.has("minecraft:wolf"), "改动区块：驯服狼写进区块档")
	assert_false(chunk_ids.has("minecraft:cow"), "未改动区块：地形生成的家畜不重复入档")
	var loose_cow := false
	for entry in loose:
		if String((entry as Dictionary).get("id", "")) == "minecraft:cow":
			loose_cow = true
	assert_false(loose_cow, "可重生成类家畜不进 loose（避免与地形重生叠加）")
	var cows_before := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"minecraft:cow":
			cows_before += 1
	assert_eq(cows_before, 1, "前置：场上只有刚生成的 1 头牛")
	assert_true(await Mc.game.end_world(true), "保存退出")
	ok = await Mc.game.start_world({"save_slot": SLOT, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "读档 start_world")
	for i in range(4):
		await get_tree().physics_frame
	var p2: McPlayer = Mc.game.player
	assert_ne(p2, null, "读档玩家")
	var v2 := _find_entity(&"minecraft:villager")
	assert_ne(v2, null, "读档后村民仍在")
	var w2 := _find_entity(&"minecraft:wolf")
	assert_ne(w2, null, "读档后驯服狼仍在")
	if w2 != null:
		assert_eq(w2.data.get("owner"), p2, "驯服主人还原为读档玩家")
		assert_eq(_FollowOwner.new()._owner(w2), p2, "follow_owner 读档后仍认主")
	var cows := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"minecraft:cow":
			cows += 1
	assert_eq(cows, cows_before - 1, "可重生成类家畜不入档 → 读档后不叠加翻倍")
	_after()

func _pending_ids_near(pos: Vector3) -> Array:
	var out: Array = []
	for c: Vector2i in Mc.entities._pending.keys():
		for entry_v: Variant in Mc.entities._pending[c]:
			var entry: Dictionary = entry_v
			var pa: Array = entry.get("pos", [0, 0, 0])
			if Vector3(pa[0], pa[1], pa[2]).distance_to(pos) < 4.0:
				out.append(String(entry.get("id", "")))
	out.sort()
	return out

func _entity_near(id: StringName, pos: Vector3) -> McEntity:
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == id \
				and e.position.distance_to(pos) < 4.0:
			return e
	return null

func test_pending_entities_survive_save_quit_reload_and_resave() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2,
		"save_slot": SLOT})
	assert_true(ok, "前置：start_world")
	var p: McPlayer = Mc.game.player
	assert_ne(p, null, "玩家已生成")
	if p == null:
		_after()
		return
	var sc: Vector2i = Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var far_c := Vector2i(sc.x + 6, sc.y)
	assert_not_null(Mc.world._gen_chunk(far_c.x, far_c.y), "远处区块生成")
	var far_col = Mc.world._column_at(far_c)
	assert_not_null(far_col, "远处区块在内存")
	if far_col == null:
		_after()
		return
	far_col.modified = false
	var ground := Vector3(far_c.x * 16 + 8, far_col.heightmap[8 + 16 * 8] + 1, far_c.y * 16 + 8)
	assert_not_null(Mc.entities.spawn(&"minecraft:villager", ground, {"persistent": true}),
		"远处村民生成")
	assert_not_null(Mc.entities.spawn(&"minecraft:wolf", ground + Vector3(1, 0, 0),
		{"tamed": true, "owner": p}), "远处驯服狼生成")
	assert_not_null(Mc.entities.spawn(&"mc:item", ground + Vector3(2, 0, 0),
		{"stack": {"item_id": "minecraft:stick", "count": 3}}), "远处掉落物生成")
	var want: Array = ["mc:item", "minecraft:villager", "minecraft:wolf"]
	assert_true(await Mc.game.end_world(true), "存档退出")
	assert_eq(Mc.entities._pending.size(), 0, "世界结束后挂起表清空")
	ok = await Mc.game.start_world({"save_slot": SLOT, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "读档：留在出生点，不去那个区块")
	await _ticks(2)
	var ids := _pending_ids_near(ground)
	assert_eq(ids, want, "读档后三个实体都在挂起表里")
	assert_null(_entity_near(&"minecraft:villager", ground), "区块没加载，村民还没出现")
	assert_true(await Mc.game.end_world(true), "不去那个区块，直接再存档退出")
	assert_eq(Mc.entities._pending.size(), 0, "世界结束后挂起表清空")
	ok = await Mc.game.start_world({"save_slot": SLOT, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "再读档")
	await _ticks(2)
	var ids2 := _pending_ids_near(ground)
	assert_eq(ids2, want, "再读档：三个实体仍在挂起表里")
	assert_not_null(Mc.world._gen_chunk(far_c.x, far_c.y), "走到那个区块")
	Mc.entities._physics_process(0.0)
	var v := _entity_near(&"minecraft:villager", ground)
	var w := _entity_near(&"minecraft:wolf", ground)
	var stick := _entity_near(&"mc:item", ground)
	assert_not_null(v, "区块加载后村民出现")
	assert_not_null(w, "区块加载后狼出现")
	assert_not_null(stick, "区块加载后掉落物出现")
	if v != null:
		assert_true(bool(v.data.get("persistent", false)), "村民仍是持久")
	if w != null:
		assert_true(bool(w.data.get("tamed", false)), "狼仍是驯服")
	if stick != null:
		assert_eq(String((stick.data.get("stack", {}) as Dictionary).get("item_id", "")),
			"minecraft:stick", "掉落物还是木头")
	_after()

func test_unloaded_modified_column_keeps_one_copy_of_its_mobs_after_resave() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2,
		"save_slot": SLOT})
	assert_true(ok, "前置：start_world")
	var sc: Vector2i = Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var far_c := Vector2i(sc.x + 6, sc.y)
	assert_not_null(Mc.world._gen_chunk(far_c.x, far_c.y), "远处区块生成")
	var far_col = Mc.world._column_at(far_c)
	assert_not_null(far_col, "远处区块在内存")
	if far_col == null:
		_after()
		return
	far_col.modified = true
	far_col.save_dirty = true
	var ground := Vector3(far_c.x * 16 + 8, far_col.heightmap[8 + 16 * 8] + 1, far_c.y * 16 + 8)
	assert_not_null(Mc.entities.spawn(&"minecraft:sheep", ground,
		{"persistent": true, "probe": "d18"}), "远处持久化的羊生成")
	assert_not_null(Mc.entities.spawn(&"minecraft:wolf", ground + Vector3(1, 0, 0),
		{"tamed": true, "owner": Mc.game.player, "probe": "d18"}), "远处驯服的狼生成")
	assert_true(await Mc.game.end_world(true), "第一次整存并退出")
	ok = await Mc.game.start_world({"save_slot": SLOT, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "读档：留在出生点，不去那个区块")
	for i in range(90):
		if Mc.world._column_at(far_c) == null:
			break
		await get_tree().process_frame
	assert_null(Mc.world._column_at(far_c), "前置：远处的已修改列已被流式加载卸载")
	assert_eq(_probe_mobs().size() + _probe_pending().size(), 2, "前置：列卸载没有弄丢任何一只")
	assert_true(await Mc.game.end_world(true), "列卸载之后再整存并退出")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(SLOT))
	assert_eq(_probe_loose(meta.get("entities", [])), 0,
		"列文件已经内嵌它们：不再写进全局清单")
	ok = await Mc.game.start_world({"save_slot": SLOT, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "再读档")
	await _ticks(2)
	assert_eq(_probe_pending(), ["minecraft:sheep", "minecraft:wolf"], "读档后每只都只有一个")
	_after()

func _probe_mobs() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null \
				and String(e.data.get("probe", "")) == "d18":
			out.append(e)
	return out

func _probe_pending() -> Array:
	var out: Array = []
	for c: Vector2i in Mc.entities._pending.keys():
		for entry_v: Variant in Mc.entities._pending[c]:
			if _is_probe((entry_v as Dictionary).get("data", {})):
				out.append(String((entry_v as Dictionary).get("id", "")))
	out.sort()
	return out

func _probe_loose(list: Variant) -> int:
	var n := 0
	for entry_v: Variant in (list as Array):
		if _is_probe((entry_v as Dictionary).get("data", {})):
			n += 1
	return n

func _is_probe(data_v: Variant) -> bool:
	return data_v is Dictionary and String((data_v as Dictionary).get("probe", "")) == "d18"

func test_haste_fatigue_reach_break_ticks() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.put_column()
	FX.fill_floor(self)
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	var bt := Mc.hooks.get_hook(&"break_ticks")
	var stone := Mc.blocks.state(&"minecraft:stone")
	var pick := _tool(&"minecraft:wooden_pickaxe")
	var base_ctx: Dictionary = p._mine_ctx()
	base_ctx["is_on_ground"] = true
	var base_ticks: int = int(bt.call(stone, pick, base_ctx))
	assert_eq(base_ticks, 23, "基线：木镐挖石 23 tick")
	assert_eq(int(base_ctx.get("haste", -1)), 0, "无效果 haste 0")
	p.add_effect(HASTE, 600, 0)
	p._survival_tick()
	var ctx: Dictionary = p._mine_ctx()
	ctx["is_on_ground"] = true
	assert_eq(int(ctx["haste"]), 1, "急迫 I → ctx.haste = 1")
	assert_almost_eq(float(ctx["mining_mult"]), 1.2, 0.0001, "急迫 I → mining_mult 1.2")
	assert_eq(int(bt.call(stone, pick, ctx)), 19, "急迫 I 木镐挖石 19 tick")
	p.remove_effect(HASTE)
	p.add_effect(FATIGUE, 600, 0)
	p._survival_tick()
	ctx = p._mine_ctx()
	ctx["is_on_ground"] = true
	assert_eq(int(ctx["mining_fatigue"]), 1, "挖掘疲劳 I → ctx.mining_fatigue = 1")
	assert_eq(int(bt.call(stone, pick, ctx)), 75, "疲劳 I 木镐挖石 75 tick")
	assert_gt(int(bt.call(stone, pick, ctx)), base_ticks, "疲劳比基线慢")
	p.remove_effect(FATIGUE)
	p._survival_tick()
	ctx = p._mine_ctx()
	ctx["is_on_ground"] = true
	assert_eq(int(bt.call(stone, pick, ctx)), base_ticks, "效果移除后回到基线")
	_after()

func test_bow_shot_wears_durability() -> void:
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.put_column()
	FX.fill_floor(self)
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	await _ticks(1)
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bow", 1))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 3))
	p.selected_slot = 0
	var broke := {"n": 0}
	Mc.events.on(&"item_broke", func(_pl, _id: StringName) -> void: broke["n"] += 1)
	Input.action_press(&"mc_use")
	await _ticks(22)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 1, "射一箭 → 弓耐久 +1")
	assert_eq(int(p.inventory.get_slot(1).count), 2, "箭 −1")
	Input.action_press(&"mc_use")
	await _ticks(22)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 2, "再射一箭 → 弓耐久 +2")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bow", 1, {"damage": 383}))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 1))
	Input.action_press(&"mc_use")
	await _ticks(22)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_true(p.inventory.get_slot(0).is_empty(), "耐久耗尽 → 弓碎")
	assert_eq(int(broke["n"]), 1, "item_broke 恰 1 次")
	_after()

func test_xp_levels_continue_past_table_end() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.put_column()
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	var curve: Array = _Rule.value(&"xp_level_curve")
	assert_eq(curve.size(), 40, "曲线 40 项（0→40 级）")
	var total := 0
	for i in range(curve.size()):
		total += int(curve[i])
	p.add_xp(total)
	assert_eq(p.xp_level, 40, "Σ 曲线 → 40 级")
	assert_eq(p.xp_points, 0, "余 0")
	var xp: Control = _XpScene.instantiate()
	add_child_autofree(xp)
	xp.bind(p)
	assert_almost_eq((xp.get_node("Fg") as Control).size.x, 0.0, 0.01, "40 级 0 点 → 经验条空")
	p.add_xp(97)
	assert_gt((xp.get_node("Fg") as Control).size.x, 0.0, "40 级段有经验 → 经验条有进度")
	p.add_xp(105)
	assert_eq(p.xp_level, 41, "40→41 级按曲线末项斜率外推（193 + 9 = 202）")
	assert_eq(p.xp_points, 0, "余 0")
	p.add_xp(211)
	assert_eq(p.xp_level, 42, "41→42 级外推（211）")
	p.add_xp(100)
	assert_eq(p.xp_points, 100, "余 100")
	assert_eq(_XpUtil.level_cost(45), int(curve[39]) + 6 * 9, "level_cost(45) 外推 = 193 + 6×9")
	assert_true(_XpUtil.spend_levels(p, 2), "40 级以上扣级成功")
	assert_eq(p.xp_level, 40, "42 级扣 2 级 → 40")
	assert_eq(p.xp_points, 100, "余点 100 不变（只扣两级开销 202 + 211 = 413）")
	assert_false(_XpUtil.spend_levels(p, 41), "等级不足扣级失败")
	assert_eq(p.xp_level, 40, "扣级失败不掉级")
	_after()

func test_zero_drop_blocks_now_drop() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.put_column()
	var cb := Mc.hooks.get_hook(&"block_drops")
	assert_true(cb.is_valid(), "block_drops 钩子已注册")
	var iron := _tool(&"minecraft:iron_pickaxe")
	var wood := _tool(&"minecraft:wooden_pickaxe")
	var hand := McStack.new()
	var special := [
		[&"minecraft:gold_ore", iron, &"minecraft:raw_gold"],
		[&"minecraft:emerald_ore", iron, &"minecraft:emerald"],
		[&"minecraft:nether_quartz_ore", wood, &"minecraft:quartz"],
		[&"minecraft:glowstone", hand, &"minecraft:glowstone_dust"],
		[&"minecraft:clay", hand, &"minecraft:clay_ball"],
		[&"minecraft:snow_block", hand, &"minecraft:snowball"],
		[&"minecraft:podzol", hand, &"minecraft:dirt"],
		[&"minecraft:deepslate", wood, &"minecraft:deepslate"],
	]
	for row: Array in special:
		var drops: Array = cb.call(Mc.blocks.state(row[0]), row[1], &"player_break")
		assert_eq(drops.size(), 1, "%s 掉 1 组" % String(row[0]))
		if drops.size() == 1:
			assert_eq((drops[0] as McStack).item_id, row[2], "%s 掉落物" % String(row[0]))
	assert_eq(((cb.call(Mc.blocks.state(&"minecraft:gold_ore"), hand, &"player_break") as Array)).size(), 0,
		"徒手金矿无掉落")
	assert_eq(((cb.call(Mc.blocks.state(&"minecraft:gold_ore"), wood, &"player_break") as Array)).size(), 0,
		"木镐 tier 0 < 2 金矿无掉落")
	var self_drops: Array[StringName] = [
		&"minecraft:acacia_log", &"minecraft:birch_log", &"minecraft:dark_oak_log",
		&"minecraft:jungle_log", &"minecraft:spruce_log",
		&"minecraft:allium", &"minecraft:blue_orchid", &"minecraft:cornflower",
		&"minecraft:dandelion", &"minecraft:lily_of_the_valley", &"minecraft:oxeye_daisy",
		&"minecraft:poppy", &"minecraft:sandstone", &"minecraft:mossy_cobblestone",
		&"minecraft:coal_block", &"minecraft:iron_block", &"minecraft:gold_block",
		&"minecraft:diamond_block", &"minecraft:red_sand", &"minecraft:redstone_block",
		&"minecraft:redstone_lamp", &"minecraft:lever", &"minecraft:piston",
		&"minecraft:sticky_piston", &"minecraft:slime_block", &"minecraft:honey_block",
		&"minecraft:rail", &"minecraft:powered_rail", &"minecraft:detector_rail",
		&"minecraft:netherrack", &"minecraft:soul_sand", &"minecraft:nether_bricks",
		&"minecraft:end_stone", &"minecraft:dragon_egg",
	]
	for id in self_drops:
		assert_true(Mc.items.has(id), "%s 已注册为物品" % String(id))
		assert_not_null((Mc.items.get_def(id) as McItemDef).icon, "%s 有图标" % String(id))
		var drops: Array = cb.call(Mc.blocks.state(id), hand, &"player_break")
		assert_eq(drops.size(), 1, "%s 掉自身" % String(id))
		if drops.size() == 1:
			assert_eq((drops[0] as McStack).item_id, id, "%s 掉落 = 自身" % String(id))
	for id in [&"minecraft:raw_gold", &"minecraft:gold_ingot", &"minecraft:emerald",
			&"minecraft:quartz", &"minecraft:clay_ball", &"minecraft:snowball"]:
		assert_true(Mc.items.has(id), "%s 已注册" % String(id))
		assert_not_null((Mc.items.get_def(id) as McItemDef).icon, "%s 有图标" % String(id))
	assert_eq(Mc.recipes.smelt_result(&"minecraft:raw_gold").result_id, &"minecraft:gold_ingot",
		"raw_gold 烧炼 → gold_ingot")
	var sticks := 0
	for i in range(600):
		for d in cb.call(Mc.blocks.state(&"minecraft:dead_bush"), hand, &"player_break"):
			if (d as McStack).item_id == &"minecraft:stick":
				sticks += 1
	assert_between(sticks, 300, 500, "枯木丛 2/3 掉木棍")
	var leaf_stats := {"sapling": 0, "stick": 0}
	for i in range(2000):
		for d in cb.call(Mc.blocks.state(&"minecraft:birch_leaves"), hand, &"player_break"):
			var did: StringName = (d as McStack).item_id
			if did == &"minecraft:oak_sapling":
				leaf_stats["sapling"] += 1
			elif did == &"minecraft:stick":
				leaf_stats["stick"] += 1
	assert_between(int(leaf_stats["sapling"]), 50, 150, "桦树叶 5% 树苗")
	assert_between(int(leaf_stats["stick"]), 15, 65, "桦树叶 2% 木棍")
	assert_eq(((cb.call(Mc.blocks.state(&"minecraft:end_portal_frame"), iron, &"player_break") as Array)).size(), 0,
		"末地传送门框架（不可破坏）无掉落")
	_after()

func test_ghost_recipes_intercepted() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	for recipe in Mc.recipes._recipes:
		if recipe.kind != &"FUEL":
			assert_true(Mc.items.has(recipe.result_id), "配方产物已注册：%s" % String(recipe.result_id))
	var cobble := Mc.items.stack(&"minecraft:cobblestone", 1)
	var empty := McStack.new()
	var slab_grid: Array[McStack] = [cobble, cobble, cobble, empty, empty, empty, empty, empty, empty]
	var slab := Mc.recipes.match(slab_grid, 3)
	assert_not_null(slab, "圆石台阶：产物已随结构方块注册，配方已烘入 → 命中")
	if slab != null:
		assert_eq(slab.result_id, &"minecraft:cobblestone_slab", "产物 = 圆石台阶")
		assert_eq(slab.result_count, 6, "3 圆石 → 6 台阶")
	var birch := Mc.items.stack(&"minecraft:birch_log", 1)
	assert_not_null(Mc.recipes.match([birch, empty, empty, empty], 2), "桦木 → 木板（产物已注册）命中")
	Mc.recipes._loading_id = &"_ghost_probe"
	var ghost := McRecipe.new()
	ghost.kind = &"CRAFT_SHAPELESS"
	ghost.ingredients = [StringName(&"minecraft:stick")] as Array[StringName]
	ghost.result_id = &"test:ghost_item"
	Mc.recipes.register(ghost)
	Mc.recipes._loading_id = &""
	var stick := Mc.items.stack(&"minecraft:stick", 1)
	assert_null(Mc.recipes.match([stick, empty, empty, empty], 2), "运行期守卫：产物未注册的配方不命中")
	Mc.recipes._rollback(&"_ghost_probe")
	assert_not_null(_match_day1_pickaxe(), "第一天 14 配方不受影响")
	_after()

func _match_day1_pickaxe() -> McRecipe:
	var planks := Mc.items.stack(&"minecraft:oak_planks", 1)
	var st := Mc.items.stack(&"minecraft:stick", 1)
	var e := McStack.new()
	return Mc.recipes.match([planks, planks, planks, e, st, e, e, st, e], 3)
