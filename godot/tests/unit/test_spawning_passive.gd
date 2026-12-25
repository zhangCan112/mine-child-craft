extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const SLICE_MIN := 25

const PASSIVE_CAP := 10

const GEN_ORIGIN := Vector2i(60, 30)
const GEN_COLS := 40

func before_each() -> void:
	SF.setup()

func after_each() -> void:
	SF.teardown(self)

func _clear_passives() -> void:
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive":
			e.despawn(false)

func test_passive_day_spawn() -> void:
	await SF.start_world(self)
	SF.day()
	_clear_passives()
	for i in range(2000):
		if Mc.entities.count_in(&"passive") > 0:
			break
		Mc.game._spawn_tick(i)
	var n := Mc.entities.count_in(&"passive")
	assert_true(n > 0, "白天平原 2000 tick 内刷出被动（实测 %d）" % n)
	assert_true(n <= 10, "被动 ≤ mob_cap 10（实测 %d）" % n)
	var by_def := {}
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive":
			by_def[e.def.id] = int(by_def.get(e.def.id, 0)) + 1
	var max_group := 0
	for v: Variant in by_def.values():
		max_group = maxi(max_group, int(v))
	assert_true(max_group >= 2, "被动成群 ≥ 2（实测最大群 %d）" % max_group)

func test_passive_stone_no_spawn() -> void:
	await SF.start_world(self)
	SF.day()
	_clear_passives()
	var stone := Mc.blocks.state(&"minecraft:stone")
	var base := Mc.game.player.global_position
	var b := Vector3i(int(base.x), 0, int(base.z))
	for dx in range(-10, 10):
		for dz in range(-10, 10):
			var c := Vector2i((b.x + dx) >> 4, (b.z + dz) >> 4)
			var col = Mc.world._column_at(c)
			if col == null:
				continue
			var ic := Vector2i((b.x + dx) & 15, (b.z + dz) & 15)
			var y: int = col.heightmap[ic.x + 16 * ic.y]
			Mc.world.edit(Vector3i(b.x + dx, y - 1, b.z + dz), stone, &"pack")
	await SF.settle(self)
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "地面全石头 → 被动 0（grass_only 拒）")

func test_passive_interval_zero() -> void:
	await SF.start_world(self)
	SF.day()
	_clear_passives()
	SF.push_rules({"spawn_passive_interval": 0})
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "节拍 0 → 被动 0（该类不刷）")

func test_passive_cap() -> void:
	await SF.start_world(self)
	SF.day()
	_clear_passives()
	var placed := 0
	for i in range(30):
		if placed >= 10:
			break
		var e := Mc.entities.spawn(&"minecraft:sheep",
			SF.surface(self, Vector2(randf_range(-30, 30), randf_range(-30, 30))))
		if e != null:
			placed += 1
	assert_eq(placed, 10, "预放 10 只羊（夹具点全可站）")
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_true(Mc.entities.count_in(&"passive") <= 10,
		"cap 10 → 不再增（实测 %d）" % Mc.entities.count_in(&"passive"))

func _start_small_world() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	SF.push_rules({"worldgen_profile": "plains"})
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 4, "ready_radius": 4})
	assert_true(ok, "R=4 start_world 前置")

func _push_gen_rules(chance: float) -> void:
	SF.push_rules({
		"spawn_gen_passive_chance": chance,
		"spawn_gen_group_min": 4,
		"spawn_gen_group_max": 4,
		"spawn_table_passive": {"minecraft:sheep": 1},
	})

func _probe_can_spawn() -> Dictionary:
	var box := {"calls": 0, "gen_flagged": 0}
	var base := Mc.hooks.get_hook(&"can_spawn")
	Mc.hooks.set_hook(&"can_spawn", func(def: McEntityDef, pos: Vector3, ctx: Dictionary) -> bool:
		box["calls"] = int(box["calls"]) + 1
		if ctx.has("from_generation"):
			box["gen_flagged"] = int(box["gen_flagged"]) + 1
		return bool(base.call(def, pos, ctx)) if base.is_valid() else false)
	return box

func _passives_in(c: Vector2i) -> Array[McEntity]:
	var out: Array[McEntity] = []
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive" \
				and _Topo.chunk_of(_Topo.floor_pos(e.global_position)) == c:
			out.append(e)
	return out

func _generate_columns() -> void:
	for i in range(GEN_COLS):
		Mc.game._streamer._do_gen(GEN_ORIGIN.x + i, GEN_ORIGIN.y)

func test_passive_beat_scans_all_candidates() -> void:
	await _start_small_world()
	SF.day()
	SF.push_rules({"spawn_table": {}, "spawn_table_extra": {},
		"spawn_table_passive": {"minecraft:sheep": 1}})
	var box := _probe_can_spawn()
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261209
	Mc.clock.tick_count = 0
	_SpawnEngine.tick(Mc.world, Mc.game.player, rng)
	var calls := int(box["calls"])
	assert_true(calls > 0, "节拍刻 passive 有尝试（实测钩子调用 %d）" % calls)
	assert_true(calls > SLICE_MIN,
		"节拍刻尝试数超过轮转切片下限 %d（R=4 共 81 候选，减去 24 格内环带外者；实测 %d）" % [SLICE_MIN, calls])
	assert_eq(int(box["gen_flagged"]), 0, "周期性刷新的 ctx 不带 from_generation（上限门照常）")

func test_gen_spawn_group_on_new_column() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(1.0)
	var box := _probe_can_spawn()
	_generate_columns()
	assert_true(int(box["calls"]) > 0, "can_spawn 钩子被调用（实测 %d）" % int(box["calls"]))
	assert_eq(int(box["gen_flagged"]), int(box["calls"]), "列生成路径每次调钩子都带 from_generation")
	var total := 0
	var herded := 0
	var one_herd_ok := true
	var size_ok := true
	var grass_ok := true
	for i in range(GEN_COLS):
		var c := Vector2i(GEN_ORIGIN.x + i, GEN_ORIGIN.y)
		var herd := _passives_in(c)
		if herd.is_empty():
			continue
		herded += 1
		total += herd.size()
		if herd.size() > 4:
			size_ok = false
		var ids := {}
		for e in herd:
			ids[e.def.id] = true
			var foot = Mc.world.get_block(Vector3i(int(e.global_position.x),
				int(e.global_position.y) - 1, int(e.global_position.z)))
			if foot == null or foot.def_id != &"minecraft:grass_block":
				grass_ok = false
		if ids.size() != 1:
			one_herd_ok = false
	assert_true(herded >= GEN_COLS / 2, "新生成列过半带群（实测 %d / %d 列）" % [herded, GEN_COLS])
	assert_true(one_herd_ok, "每个带群列恰一群（同列单一 def）")
	assert_true(size_ok, "群规模不超 rule 上界 4（实测总 %d）" % total)
	assert_true(grass_ok, "全部站在草方块上（can_spawn 草方块门生效）")
	assert_true(total > PASSIVE_CAP,
		"地形生成路径不受 mob_cap.passive %d 封顶（实测 %d）" % [PASSIVE_CAP, total])

func test_gen_spawn_zero_rule_no_animals() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(0.0)
	var box := _probe_can_spawn()
	_generate_columns()
	var n := 0
	for i in range(GEN_COLS):
		n += _passives_in(Vector2i(GEN_ORIGIN.x + i, GEN_ORIGIN.y)).size()
	assert_eq(n, 0, "概率 0 → 40 个新生成列被动 0")
	assert_eq(int(box["calls"]), 0, "概率 0 → 不调 can_spawn（列生成路径）")

func test_gen_spawn_not_on_restored_column() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(1.0)
	var c := Vector2i(GEN_ORIGIN.x, GEN_ORIGIN.y)
	var col = Mc.world._gen_chunk(c.x, c.y)
	col.state = _Column._LOADING
	var box := _probe_can_spawn()
	Mc.game._streamer._do_gen(c.x, c.y)
	assert_eq(int(box["calls"]), 0, "LOADING 入表路径不调 can_spawn（不触发地形生成动物群）")
	assert_eq(_passives_in(c).size(), 0, "LOADING 入表路径该列被动 0")

func test_gen_spawn_on_bridge_handled_column() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(1.0)
	var st: Node = Mc.game._streamer
	var handled: String = st.HANDLED
	st.set_executor(func(kind: String, req: Dictionary):
		if kind != "gen":
			return null
		var bc := Vector2i(int(req["cx"]), int(req["cz"]))
		st._gen_commit(bc, Mc.world._gen_chunk(bc.x, bc.y))
		return handled)
	var c := Vector2i(GEN_ORIGIN.x, GEN_ORIGIN.y)
	st._do_gen(c.x, c.y)
	var herd := _passives_in(c)
	assert_false(herd.is_empty(), "桥接管的新生成列带动物群（实测 %d 只）" % herd.size())
	assert_true(herd.size() <= 4, "群规模不超 rule 上界 4（实测 %d）" % herd.size())
	st.set_executor(Callable())

func test_gen_passive_not_growing_across_reload() -> void:
	var slot := 1
	Mc.save.delete(slot)
	var opts := {"seed": 1, "view_radius": 3, "ready_radius": 3, "save_slot": slot}
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	SF.push_rules({"spawn_passive_interval": 0, "worldgen_profile": "plains"})
	_push_gen_rules(0.5)
	var ok: bool = await Mc.game.start_world(opts)
	assert_true(ok, "首次 start_world 前置")
	var n0 := Mc.entities.count_in(&"passive")
	assert_true(n0 > 0, "首次进场带地形生成动物（实测 %d）" % n0)
	for i in range(3):
		var ended := {"ok": false}
		Mc.events.on(&"world_ended", func() -> void: ended["ok"] = true)
		await Mc.game.end_world(true)
		assert_true(bool(ended["ok"]), "第 %d 次 end_world 派发 world_ended" % (i + 1))
		assert_eq(Mc.entities.all().size(), 0, "第 %d 次 end_world 后实体清单为空" % (i + 1))
		assert_eq(Mc.entities._pending.size(), 0, "第 %d 次 end_world 后挂起表为空" % (i + 1))
		var ok2: bool = await Mc.game.start_world(opts)
		assert_true(ok2, "第 %d 次重进 start_world 前置" % (i + 1))
		var n := Mc.entities.count_in(&"passive")
		assert_true(n <= n0 and n0 - n <= 4,
			"第 %d 次重进被动数不增长（首次 %d，实测 %d）" % [i + 1, n0, n])
	Mc.save.delete(slot)

func _slot_world(slot: int) -> Dictionary:
	Mc.save.delete(slot)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	SF.push_rules({"spawn_passive_interval": 0, "worldgen_profile": "plains", "sheep_graze_interval": 1000000})
	_push_gen_rules(0.5)
	return {"seed": 1, "view_radius": 3, "ready_radius": 3, "save_slot": slot}

func _gen_passive() -> McEntity:
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive" and not bool(e.data.get("persistent", false)):
			return e
	return null

func _stone_at(col, c: Vector2i) -> bool:
	var cell := Vector3i(c.x * 16 + 8, int(col.heightmap[8 + 16 * 8]), c.y * 16 + 8)
	return Mc.world.edit(cell, Mc.blocks.state(&"minecraft:stone"), &"pack")

func test_gen_passive_in_other_modified_column_not_duplicated() -> void:
	var slot := 2
	var opts := _slot_world(slot)
	assert_true(await Mc.game.start_world(opts), "首次 start_world 前置")
	var n0 := Mc.entities.count_in(&"passive")
	assert_gt(n0, 8, "首次进场带地形生成动物（实测 %d）" % n0)
	var sheep := _gen_passive()
	assert_not_null(sheep, "取一只地形生成的被动生物")
	if sheep == null:
		return
	var home := _Topo.chunk_of(_Topo.floor_pos(sheep.global_position))
	var host := home + Vector2i(2, 0)
	var hcol = Mc.world._column_at(host)
	assert_not_null(hcol, "东隔一列已加载（%s）" % host)
	if hcol == null:
		return
	assert_true(_stone_at(hcol, host), "东列放一块石头 → 该列随存档恢复")
	sheep.teleport(Vector3(host.x * 16 + 8.5, float(hcol.heightmap[8 + 16 * 8]) + 1.0, host.y * 16 + 8.5))
	assert_true(bool(hcol.modified), "前置：东列已标记 modified")
	assert_true(await Mc.game.end_world(true), "存档退出")
	assert_true(await Mc.game.start_world(opts), "重进")
	var n := Mc.entities.count_in(&"passive")
	assert_eq(n, n0, "站在别的已修改列里的那只不重复：出生列整群重新生成，它不再随列恢复（首次 %d，重进 %d）" % [n0, n])
	Mc.save.delete(slot)

func test_gen_passive_home_modified_column_keeps_herd() -> void:
	var slot := 3
	var opts := _slot_world(slot)
	assert_true(await Mc.game.start_world(opts), "首次 start_world 前置")
	var n0 := Mc.entities.count_in(&"passive")
	assert_gt(n0, 8, "首次进场带地形生成动物（实测 %d）" % n0)
	var sheep := _gen_passive()
	assert_not_null(sheep, "取一只地形生成的被动生物")
	if sheep == null:
		return
	var home := _Topo.chunk_of(_Topo.floor_pos(sheep.global_position))
	var hcol = Mc.world._column_at(home)
	assert_not_null(hcol, "出生列在表（%s）" % home)
	if hcol == null:
		return
	assert_true(_stone_at(hcol, home), "出生列放一块石头 → 该列随存档恢复、不再重新生成")
	assert_true(bool(hcol.modified), "前置：出生列已标记 modified")
	assert_true(await Mc.game.end_world(true), "存档退出")
	assert_true(await Mc.game.start_world(opts), "重进")
	var n := Mc.entities.count_in(&"passive")
	assert_eq(n, n0, "出生列随档恢复时这群原样保留，不因「可再生」被丢（首次 %d，重进 %d）" % [n0, n])
	Mc.save.delete(slot)
