extends GutTest

const DIR := "res://packs/trial"
const VANILLA := "res://packs/vanilla"
const SKIN := &"trial:bare"
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const OVEN_POS := Vector3i(4, 70, 4)
const P_POS := Vector3(4.5, 0.1, 4.5)
const D_POS := Vector3(8.5, 0.1, 4.5)

func after_each() -> void:
	Mc.packs.unload(&"trial")
	Mc.packs.unload(&"vanilla")
	if Mc.hud != null:
		Mc.hud._on_world_ended()
		Mc.hud.set_skin(&"mc_bare")
	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		Mc.game.player.free()
	Mc.game.player = null
	Mc.events.off_all(self)
	Mc.game._current_slot = -1
	Mc.world._end()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	_remove_slot()

func _remove_slot() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for d: String in DirAccess.get_directories_at(dir):
		for f: String in DirAccess.get_files_at(dir + d):
			DirAccess.remove_absolute(dir + d + "/" + f)
		DirAccess.remove_absolute(dir + d)

func _put_test_column() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func test_load_registers_block_and_recipe() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_false(Mc.packs.load(DIR), "已加载 → false")
	assert_false(Mc.packs.load("res://packs/__nope__"), "目录不存在 → false")
	assert_eq(Mc.packs.list(), [&"trial"] as Array[StringName])
	assert_true(Mc.blocks.has(&"trial:test_block"))
	var def := Mc.blocks.get_def(&"trial:test_block")
	assert_almost_eq(def.hardness, 1.5, 0.0001)
	assert_eq(def.render_kind, &"cube")
	var w := Mc.items.stack(&"minecraft:oak_planks")
	var e := Mc.items.stack(&"minecraft:oak_planks", 0)
	var grid: Array[McStack] = [w, w, w, w]
	var r := Mc.recipes.match(grid, 2)
	assert_not_null(r, "2x2 木板 → trial:test_block")
	if r != null:
		assert_eq(r.result_id, &"trial:test_block")
	var shifted: Array[McStack] = [e, e, e, e, w, w, e, w, w]
	assert_not_null(Mc.recipes.match(shifted, 3), "3x3 内整体平移仍匹配")
	var bad: Array[McStack] = [e, e, e, e, w, w, e, w, e]
	assert_null(Mc.recipes.match(bad, 3), "少一格不匹配")

func test_unload_rolls_back_then_reload() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_true(Mc.packs.unload(&"trial"))
	assert_false(Mc.blocks.has(&"trial:test_block"))
	assert_eq(Mc.packs.list().size(), 0)
	var w := Mc.items.stack(&"minecraft:oak_planks")
	var grid: Array[McStack] = [w, w, w, w]
	assert_null(Mc.recipes.match(grid, 2), "卸载后配方回滚")
	assert_true(Mc.packs.load(DIR), "再加载")
	assert_true(Mc.blocks.has(&"trial:test_block"))

func test_review_a_revisions() -> void:
	assert_eq(Mc.version(), "0.1", "version() 回 API 版本 0.1")
	assert_true(Mc.packs.load(DIR))
	var e := Mc.items.stack(&"minecraft:oak_planks", 0)
	var w := Mc.items.stack(&"minecraft:oak_planks")
	var col: Array[McStack] = [e, w, e, w]
	var r := Mc.recipes.match(col, 2)
	assert_not_null(r, "[.S.,.S.] 裁包围盒后匹配")
	if r != null:
		assert_eq(r.result_id, &"trial:stick")
	var col3: Array[McStack] = [e, e, e, e, w, e, e, w, e]
	assert_not_null(Mc.recipes.match(col3, 3), "3x3 内 1x2 列仍匹配")
	var s := Mc.blocks.state(&"trial:test_block", {"facing": "south"})
	assert_true(s.props == {"facing": "south"}, "合法非缺省属性保留")
	var s2 := Mc.blocks.state(&"trial:test_block", {"facing": "north"})
	assert_eq(s2.props.size(), 0, "等于缺省值（首值）的属性不写入")
	var s3 := s.with({"facing": "north"})
	assert_eq(s3.props.size(), 0, "with() 回缺省值同样去掉")
	var s4 := s.with({"bogus": 1, "facing": "east"})
	assert_true(s4.props == {"facing": "east"}, "未知属性丢弃、合法属性保留")
	var air := Mc.blocks.state(&"mc:unregistered", {"facing": "north"})
	assert_true(air.is_air(), "未注册 id → 报错回空气")
	assert_false(Mc.packs.load("res://tests/fixtures/broken_pack"), "零数据包 load → false")
	assert_false(Mc.packs.has(&"broken"), "零数据包不进 _order")
	for err in get_errors():
		err.handled = true

func test_can_edit_hook_args() -> void:
	assert_true(Mc.packs.load(DIR))
	_put_test_column()
	var calls: Array = []
	var rec := func(kind: StringName, pos: Vector3i, state: McBlockState, player) -> bool:
		calls.append([kind, pos, state, player])
		return true
	var h := Mc.hooks.set_hook(&"can_edit", rec)
	var pos := Vector3i(4, 70, 4)
	var block := Mc.blocks.state(&"trial:test_block")
	assert_true(Mc.world.edit(pos, block, &"player_place"), "place 放行")
	assert_true(Mc.world.edit(pos, _Column.Section._AIR, &"player_break"), "break 放行")
	Mc.hooks.reset(h)
	assert_eq(calls.size(), 2, "钩子恰调 2 次")
	if calls.size() == 2:
		assert_eq(calls[0][0], &"player_place", "① kind = player_place")
		assert_eq(calls[0][1], pos, "① pos = 目标格")
		assert_eq((calls[0][2] as McBlockState).def_id, &"trial:test_block", "① place 时 state = 将放置的新方块")
		assert_true(calls[0][3] == null or calls[0][3] is McPlayer, "① player = McPlayer | null")
		assert_eq(calls[1][0], &"player_break", "② kind = player_break")
		assert_eq((calls[1][2] as McBlockState).def_id, &"trial:test_block", "② break 时 state = 被替换的旧方块")
		assert_true(calls[1][3] == null or calls[1][3] is McPlayer, "② player = McPlayer | null")
	Mc.world._end()

func test_container_and_use_block_hook() -> void:
	_remove_slot()
	assert_true(Mc.packs.load(DIR))
	assert_true(Mc.blocks.has(&"trial:oven"))
	var odef := Mc.blocks.get_def(&"trial:oven")
	assert_eq(odef.inventory_size, 3, "oven inventory_size = 3")
	assert_eq(odef.screen, &"furnace", "oven screen = furnace")
	assert_almost_eq(odef.hardness, 3.5, 0.0001, "oven hardness = 3.5")
	_put_test_column()
	var oven := Mc.blocks.state(&"trial:oven")
	assert_true(Mc.world.edit(OVEN_POS, oven), "edit 放 oven")
	var c := Mc.world.get_container(OVEN_POS)
	assert_not_null(c, "get_container 非空")
	if c == null:
		return
	assert_eq(c.size, 3, "容器 3 槽")
	var st := McStack.new()
	st.item_id = &"minecraft:oak_planks"
	st.count = 7
	c.set_slot(1, st)
	Mc.game._current_slot = 1
	assert_true(await Mc.save.save(1), "save 完成")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	assert_null(Mc.world.get_container(OVEN_POS), "世界已清 → null")
	assert_true(Mc.save.load(1), "load(1)")
	var col = Mc.world._column_at(Vector2i.ZERO)
	assert_not_null(col, "存档列回载")
	if col != null and col.state < _Column._GENERATED:
		col.state = _Column._GENERATED
	var c2 := Mc.world.get_container(OVEN_POS)
	assert_not_null(c2, "载入后容器重建")
	if c2 != null:
		assert_eq(c2.size, 3, "重建容器 3 槽")
		assert_eq(c2.get_slot(1).item_id, &"minecraft:oak_planks", "槽 1 planks")
		assert_eq(c2.get_slot(1).count, 7, "槽 1 ×7")
	var cb := Mc.hooks.get_hook(&"use_block")
	assert_true(cb.is_valid(), "use_block 钩子已注册")
	assert_true(cb.call(OVEN_POS, Mc.blocks.state(&"trial:test_block"), null, null),
		"test_block → 消费 true")
	assert_false(cb.call(OVEN_POS, Mc.blocks.state(&"trial:oven"), null, null),
		"其它方块 → false")
	assert_true(Mc.packs.unload(&"trial"))
	assert_not_null(Mc.world.get_container(OVEN_POS), "unload 后盖戳状态值语义不变（容器可访问）")
	assert_false(Mc.hooks.get_hook(&"use_block").is_valid(), "teardown 后钩子空")
	assert_true(Mc.packs.load(DIR), "再加载")
	var c3 := Mc.world.get_container(OVEN_POS)
	assert_not_null(c3, "重注册后容器恢复")
	if c3 != null:
		assert_eq(c3.get_slot(1).item_id, &"minecraft:oak_planks", "内容恢复 planks")
		assert_eq(c3.get_slot(1).count, 7, "内容恢复 ×7")
	assert_true(c3 == c2, "同一登记对象（字典常驻）")

func test_oven_smelts_via_vanilla_logic() -> void:
	_remove_slot()
	assert_true(Mc.packs.load(DIR), "trial（oven + bake 配方）")
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla（熔炉逻辑 + 煤燃料）")
	_put_test_column()
	var oven := Mc.blocks.state(&"trial:oven")
	assert_true(Mc.world.edit(OVEN_POS, oven), "edit 放 trial:oven")
	var c := Mc.world.get_container(OVEN_POS)
	assert_not_null(c, "容器前置")
	if c == null:
		return
	var progress: Array = []
	Mc.events.on(&"furnace_progress", func(_pos: Vector3i, _b: float, _k: float) -> void:
		progress.append(1))
	c.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 1))
	c.set_slot(1, Mc.items.stack(&"minecraft:coal", 1))
	var target := Mc.clock.tick_count + 44
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	assert_eq(c.get_slot(2).item_id, &"trial:baked", "40 tick 出 1 件 trial:baked")
	assert_eq(c.get_slot(2).count, 1, "count 1")
	assert_true(progress.size() >= 20, "收到 furnace_progress（%d 次）" % progress.size())
	assert_true(Mc.packs.unload(&"trial"), "收尾 unload trial")

func _mob_fixture() -> McPlayer:
	assert_true(Mc.packs.load(DIR), "trial 载入")
	_put_test_column()
	FX.put_floor_body(self)
	return FX.make_player(self, P_POS)

func _rule(name: StringName, default: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, default) if cb.is_valid() else default

func _pellets() -> Array:
	var out: Array = []
	for x in Mc.entities.all():
		if x.def != null and x.def.id == &"trial:pellet":
			out.append(x)
	return out

func test_mob_goal_runs() -> void:
	var p := _mob_fixture()
	var spawned: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"trial:pellet":
			spawned.append(x))
	var e := Mc.entities.spawn(&"trial:drone", D_POS)
	assert_not_null(e, "spawn(trial:drone) 非空")
	if e == null:
		return
	assert_eq(e.def.id, &"trial:drone")
	assert_eq(e.def.kind, &"mob")
	assert_eq(e.def.physics_kind, &"character")
	assert_eq(e.def.category, &"hostile")
	assert_almost_eq(e.def.max_health, 5.0, 0.0001, "HP 5")
	assert_almost_eq(e.def.move_speed, 0.2, 0.0001, "移速 0.2")
	assert_true(e.def.hitbox == Vector2(0.5, 0.5), "hitbox (0.5, 0.5)")
	assert_almost_eq(e.def.follow_range, 16.0, 0.0001, "follow_range 16")
	assert_eq(e.def.goals.size(), 2, "goals = Orbit + Pellet")
	var slots: Array = (e.get("_selector") as RefCounted).get("_slots")
	assert_eq(slots.size(), 2, "选择器 2 槽")
	assert_true(slots[0].goal is Orbit and int(slots[0].priority) == 1, "槽 0 = Orbit p=1")
	assert_true(slots[1].goal is Pellet and int(slots[1].priority) == 2, "槽 1 = Pellet p=2")
	assert_eq((slots[0].goal as McGoal).controls, McGoal.MOVE, "Orbit.controls = MOVE")
	assert_eq((slots[1].goal as McGoal).controls, 0, "Pellet.controls = 0（目标类）")
	var guard := 0
	while guard < 10 and not bool(slots[0].running):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(slots[0].running), "≤ 10 tick Orbit 运行（%d tick）" % guard)
	assert_true(bool(slots[1].running), "Pellet 目标 goal 运行")
	assert_eq(e.target(), p, "Pellet 锁玩家为 target")
	var t0 := int(e.data.get("orbit_ticks", 0))
	await FX.push_ticks(self, 5)
	assert_eq(int(e.data.get("orbit_ticks", 0)), t0 + 5, "Orbit.tick 每 tick 被调（orbit_ticks +5）")
	guard = 0
	while guard < 200 and spawned.size() < 4:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(spawned.size() >= 4, "200 tick 内 trial:pellet ≥ 4（实测 %d，%d tick）" % [spawned.size(), guard])
	assert_true(e.data.get("cd_pellet") != null and int(e.data["cd_pellet"]) > 0, "发射后进冷却")

func test_pellet_ballistic_launch() -> void:
	var p := _mob_fixture()
	var e := Mc.entities.spawn(&"trial:drone", D_POS)
	assert_not_null(e)
	if e == null:
		return
	var expect := (p.global_position - e.global_position).normalized()
	var first: McEntity = null
	var guard := 0
	while guard < 60 and (first == null or first.velocity.length() < 1.0):
		await FX.push_ticks(self, 1)
		guard += 1
		if first == null:
			var ps := _pellets()
			if ps.size() > 0:
				first = ps[0]
	assert_not_null(first, "60 tick 内发出 pellet")
	if first == null:
		return
	assert_eq(first.def.kind, &"projectile")
	assert_eq(first.def.physics_kind, &"ballistic", "pellet physics_kind = ballistic")
	assert_true(first.def.hitbox == Vector2(0.25, 0.25), "pellet hitbox (0.25, 0.25)")
	assert_eq(first.data.get("owner"), e, "data.owner == drone")
	assert_almost_eq(float(first.data.get("damage", 0.0)), 1.0, 0.0001, "data.damage = 1.0")
	var got := first.velocity.normalized()
	assert_true(got.distance_to(expect) < 0.05, "launch 方向 ≈ 玩家 − drone 归一（%s vs %s）" % [got, expect])
	assert_almost_eq(first.velocity.length(), 20.0, 0.01, "初速 20 格/秒")
	var h0 := p.health
	guard = 0
	while guard < 30 and p.health >= h0 and is_instance_valid(first) and not first.is_queued_for_deletion() \
			and not bool(first.data.get("stuck", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(p.health < h0 or not is_instance_valid(first) or bool(first.data.get("stuck", false)),
		"30 tick 内命中玩家（health %s → %s，%d tick）或卡方块" % [h0, p.health, guard])
	if p.health < h0:
		assert_almost_eq(h0 - p.health, 1.0, 0.0001, "命中 −1")
		assert_false(_pellets().has(first), "命中后 pellet despawn（不在清单）")

func test_skin_switch() -> void:
	assert_false(Mc.hud._skins.has(SKIN), "加载前无 trial 皮肤")
	assert_true(Mc.packs.load(DIR))
	assert_true(Mc.hud._skins.has(SKIN), "register_skin 已登记")
	var skin: McHudSkin = Mc.hud._skins[SKIN]
	assert_false(skin.touch, "trial:bare 非触屏皮肤")
	assert_true(skin.scenes.has(&"hotbar") and skin.scenes.has(&"health"), "scenes = {hotbar, health}")
	FX.put_floor_body(self)
	FX.make_player(self, P_POS)
	Mc.hud._on_world_started()
	var hb0: Control = Mc.hud._residents.get(&"hotbar")
	assert_not_null(hb0, "常驻 hotbar 已建")
	if hb0 != null:
		assert_true(hb0.scene_file_path.contains("public/hud/hotbar_base.tscn"), "加载前 = 基场景（%s）" % hb0.scene_file_path)
	Mc.hud.set_skin(SKIN)
	assert_eq(Mc.hud._current_skin, SKIN, "当前皮肤 = trial:bare")
	var hb: Control = Mc.hud._residents.get(&"hotbar")
	var he: Control = Mc.hud._residents.get(&"health")
	assert_not_null(hb)
	assert_not_null(he)
	if hb != null and he != null:
		assert_true(hb.scene_file_path.contains("trial/hud/"), "hotbar 常驻根 = trial/hud/（%s）" % hb.scene_file_path)
		assert_true(he.scene_file_path.contains("trial/hud/"), "health 常驻根 = trial/hud/（%s）" % he.scene_file_path)
		assert_not_null(hb.get("tex_panel"), "hotbar 底图换纯色贴图")
		assert_not_null(he.get("tex_full"), "health 满心换纯色贴图")
	var xp: Control = Mc.hud._residents.get(&"xp")
	if xp != null:
		assert_true(xp.scene_file_path.contains("public/hud/xp_base.tscn"), "未提供组件回落基场景")
	Mc.hud.set_skin(&"mc_bare")
	var hb2: Control = Mc.hud._residents.get(&"hotbar")
	assert_not_null(hb2)
	if hb2 != null:
		assert_true(hb2.scene_file_path.contains("public/hud/hotbar_base.tscn"), "set_skin(mc_bare) 回落（%s）" % hb2.scene_file_path)
		assert_null(hb2.get("tex_panel"), "回落后底图为空")

func test_rule_override_chain() -> void:
	assert_true(Mc.packs.load(DIR), "trial 单包")
	assert_almost_eq(float(_rule(&"trial_speed", 1.0)), 2.0, 0.0001, "trial_speed 覆盖 → 2.0")
	assert_almost_eq(float(_rule(&"gravity", 0.5)), 0.5, 0.0001, "无 vanilla：其余键回缺省")
	assert_eq(_rule(&"nope", 7), 7, "未知键回缺省")
	assert_true(Mc.packs.unload(&"trial"))
	assert_true(Mc.packs.load(VANILLA), "vanilla 先载")
	assert_true(Mc.packs.load(DIR), "trial 后载（同级后注册者赢）")
	assert_almost_eq(float(_rule(&"trial_speed", 1.0)), 2.0, 0.0001, "双包：trial_speed 仍 2.0")
	assert_almost_eq(float(_rule(&"gravity", 0.0)), 0.08, 0.000001, "双包：vanilla gravity 0.08 不受影响（链回前赢家）")
	assert_almost_eq(float(_rule(&"reach_block", 0.0)), 4.5, 0.000001, "双包：vanilla reach_block 4.5 链回")
	assert_true(Mc.packs.unload(&"trial"))
	assert_eq(_rule(&"trial_speed", 1.0), 1.0, "卸 trial → vanilla 表对未知键回缺省")
	assert_almost_eq(float(_rule(&"gravity", 0.0)), 0.08, 0.000001, "卸 trial 后 vanilla 表完好")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_true(Mc.packs.load(DIR), "trial 先载")
	assert_true(Mc.packs.load(VANILLA), "vanilla 后载")
	assert_eq(_rule(&"trial_speed", 1.0), 1.0, "实测：trial 先于 vanilla → vanilla 整表覆盖（覆盖依赖加载序）")

func test_unload_rolls_back_all() -> void:
	assert_true(Mc.packs.load(DIR))
	_put_test_column()
	var e := Mc.entities.spawn(&"trial:drone", D_POS)
	assert_not_null(e, "加载期 spawn drone 非空")
	assert_true(Mc.packs.unload(&"trial"))
	assert_false(Mc.blocks.has(&"trial:test_block"), "方块回滚")
	assert_false(Mc.hud._skins.has(SKIN), "皮肤回滚（G2）")
	assert_eq(_rule(&"trial_speed", 1.0), 1.0, "rule 覆盖回滚")
	assert_false(Mc.hooks.get_hook(&"use_block").is_valid(), "use_block 钩子回滚")
	assert_false(Mc.hooks.get_hook(&"rule").is_valid(), "rule 钩子回滚")
	assert_null(Mc.entities.spawn(&"trial:drone", D_POS), "实体 def 回滚 → spawn null（G1）")
	for err in get_errors():
		err.handled = true
	Mc.world._end()
	assert_true(Mc.packs.load(DIR), "再加载")
	assert_true(Mc.blocks.has(&"trial:test_block"), "方块恢复")
	assert_true(Mc.hud._skins.has(SKIN), "皮肤恢复")
	assert_almost_eq(float(_rule(&"trial_speed", 1.0)), 2.0, 0.0001, "rule 覆盖恢复")
	assert_true(Mc.hooks.get_hook(&"use_block").is_valid(), "钩子恢复")
	_put_test_column()
	var e2 := Mc.entities.spawn(&"trial:drone", D_POS)
	assert_not_null(e2, "实体 def 恢复 → spawn 非空")
	assert_not_null(Mc.entities.spawn(&"trial:pellet", D_POS + Vector3(0, 1, 0)), "pellet def 恢复")

func test_all_hook_signatures() -> void:
	var p := _mob_fixture()
	var e := Mc.entities.spawn(&"trial:drone", D_POS)
	assert_not_null(e)
	if e == null:
		return
	var block := Mc.blocks.state(&"trial:test_block")
	var tool := Mc.items.stack(&"minecraft:oak_planks", 1)
	var rec: Dictionary = {}
	var hs: Array[int] = []
	var sigs: Dictionary = {
		&"rule": func(name: StringName, default: Variant) -> Variant:
			rec[&"rule"] = [name, default]
			return default,
		&"use_block": func(pos: Vector3i, state: McBlockState, player: McPlayer, t: McStack) -> bool:
			rec[&"use_block"] = [pos, state, player, t]
			return true,
		&"damage_amount": func(target, amount: float, source: Dictionary) -> float:
			rec[&"damage_amount"] = [target, amount, source]
			return amount,
		&"exhaustion": func(amount: float, action: StringName, who: McPlayer) -> float:
			rec[&"exhaustion"] = [amount, action, who]
			return 0.25,
		&"break_ticks": func(state: McBlockState, t: McStack, ctx: Dictionary) -> int:
			rec[&"break_ticks"] = [state, t, ctx]
			return 7,
		&"block_drops": func(state: McBlockState, t: McStack, cause: StringName) -> Array[McStack]:
			rec[&"block_drops"] = [state, t, cause]
			return [tool],
		&"entity_drops": func(ent: McEntity, ctx: Dictionary) -> Array[McStack]:
			rec[&"entity_drops"] = [ent, ctx]
			return [],
		&"xp_reward": func(source: Variant, ctx: Dictionary) -> int:
			rec[&"xp_reward"] = [source, ctx]
			return 3,
		&"can_spawn": func(def: McEntityDef, pos: Vector3, ctx: Dictionary) -> bool:
			rec[&"can_spawn"] = [def, pos, ctx]
			return true,
		&"can_edit": func(kind: StringName, pos: Vector3i, state: McBlockState, who: McPlayer) -> bool:
			rec[&"can_edit"] = [kind, pos, state, who]
			return true,
		&"death_penalty": func(who: McPlayer) -> Dictionary:
			rec[&"death_penalty"] = [who]
			return {"drop_inventory": false, "xp": 0.0},
		&"death_message": func(who: McPlayer, cause: Dictionary) -> String:
			rec[&"death_message"] = [who, cause]
			return "你死了",
		&"break_group": func(pos: Vector3i, state: McBlockState, cause: StringName) -> Array[Vector3i]:
			rec[&"break_group"] = [pos, state, cause]
			return [],
		&"redstone_activate": func(pos: Vector3i, state: McBlockState, power: int, prev_power: int) -> bool:
			rec[&"redstone_activate"] = [pos, state, power, prev_power]
			return true,
	}
	assert_eq(sigs.size(), 14, "14 钩子")
	for h in sigs.keys():
		hs.append(Mc.hooks.set_hook(h, sigs[h]))
		assert_true(Mc.hooks.get_hook(h).is_valid(), "get_hook(%s) 非空" % h)
	assert_eq(Mc.hooks.get_hook(&"rule").call(&"gravity", 0.5), 0.5)
	assert_true(bool(Mc.hooks.get_hook(&"use_block").call(OVEN_POS, block, p, tool)))
	assert_true(bool(Mc.hooks.get_hook(&"redstone_activate").call(OVEN_POS, block, 15, 0)),
		"redstone_activate(pos, state, power, prev_power) -> bool")
	var ra: Array = rec.get(&"redstone_activate", [])
	assert_eq(ra.size(), 4, "redstone_activate 四参")
	if ra.size() == 4:
		assert_eq(ra[0], OVEN_POS, "redstone_activate.pos")
		assert_eq(ra[1], block, "redstone_activate.state: McBlockState")
		assert_true(ra[2] is int and ra[3] is int, "redstone_activate.power / prev_power: int")
	assert_almost_eq(float(Mc.hooks.get_hook(&"damage_amount").call(e, 1.5, {"kind": &"attack"})), 1.5, 0.0001)
	var mine_ctx: Dictionary = p._mine_ctx()
	assert_eq(Mc.hooks.get_hook(&"break_ticks").call(block, tool, mine_ctx), 7)
	for k in ["is_underwater", "is_on_ground", "haste", "mining_fatigue"]:
		assert_true(mine_ctx.has(k), "break_ticks.ctx 含 %s" % k)
	assert_true(mine_ctx.is_underwater is bool and mine_ctx.is_on_ground is bool and mine_ctx.haste is int, "break_ticks.ctx 类型")
	assert_eq((Mc.hooks.get_hook(&"block_drops").call(block, tool, &"player_break") as Array).size(), 1)
	var spawn_ctx := {"category_count": 0, "block_light": 0, "sky_light": 7, "is_surface": true,
		"biome": &"minecraft:plains", "chunk_count": 1, "ground": &"minecraft:grass_block"}
	assert_true(bool(Mc.hooks.get_hook(&"can_spawn").call(e.def, P_POS, spawn_ctx)))
	assert_true(bool(Mc.hooks.get_hook(&"can_edit").call(&"player_place", OVEN_POS, block, p)))
	var dp: Dictionary = Mc.hooks.get_hook(&"death_penalty").call(p)
	assert_true(dp.has("drop_inventory") and dp.has("xp"), "death_penalty 返回 {drop_inventory, xp}")
	var dm: String = String(Mc.hooks.get_hook(&"death_message").call(p, {"kind": &"fall", "attacker_id": &"", "projectile": false}))
	assert_eq(dm, "你死了", "death_message(player, cause) -> String")
	var dm_args: Array = rec.get(&"death_message", [])
	assert_eq(dm_args.size(), 2, "death_message 两参")
	if dm_args.size() == 2:
		assert_true(dm_args[0] == p and dm_args[1] is Dictionary, "death_message.player / cause 类型")
		for k in ["kind", "attacker_id", "projectile"]:
			assert_true((dm_args[1] as Dictionary).has(k), "death_message.cause 含 %s" % k)
	assert_true(p.damage(1.0, {"kind": &"attack"}), "玩家 damage 经钩子放行")
	assert_eq(rec.get(&"damage_amount", [])[0], p, "damage_amount.target = 玩家")
	assert_true((rec.get(&"damage_amount", [{}, {}, {}])[2]) is Dictionary, "damage_amount.source: Dictionary")
	var ex0 := p.exhaustion
	p._exhaust(&"mine")
	var ex: Array = rec.get(&"exhaustion", [])
	assert_eq(ex.size(), 3, "exhaustion 三参")
	if ex.size() == 3:
		assert_true(ex[0] is float and ex[1] is StringName and ex[2] == p, "exhaustion(amount: float, action: StringName, player)")
		assert_almost_eq(p.exhaustion - ex0, 0.25, 0.0001, "钩子返回值累进 exhaustion")
	e.despawn(true)
	var ed: Array = rec.get(&"entity_drops", [])
	assert_eq(ed.size(), 2, "entity_drops(entity, ctx)")
	if ed.size() == 2:
		assert_eq(ed[0], e, "entity_drops.entity")
		var ecx: Dictionary = ed[1]
		for k in ["last_attacker", "looting_level", "cause"]:
			assert_true(ecx.has(k), "entity_drops.ctx 含 %s" % k)
		assert_true(ecx.looting_level is int and ecx.cause is StringName, "entity_drops.ctx 类型")
		if ecx.has("burning"):
			assert_true(ecx.burning is bool, "entity_drops.ctx.burning: bool")
	var xr: Array = rec.get(&"xp_reward", [])
	assert_eq(xr.size(), 2, "xp_reward(source, ctx)")
	if xr.size() == 2:
		var src: Variant = xr[0]
		assert_true(src is McEntity or (src is Dictionary and src.has("entity")), "xp_reward.source = 实体或 {entity}")
		var xctx: Dictionary = xr[1]
		assert_true(xctx.has("attacker") and xctx.has("tool"), "xp_reward.ctx = {attacker, tool}")
	Mc.world.edit(Vector3i(4, 70, 5), block, &"player_place")
	await FX.push_ticks(self, 1)
	Mc.world.edit(Vector3i(4, 70, 5), _Column.Section._AIR, &"player_break")
	await FX.push_ticks(self, 2)
	var bd: Array = rec.get(&"block_drops", [])
	assert_eq(bd.size(), 3, "block_drops(state, tool, cause)")
	if bd.size() == 3:
		assert_true(bd[0] is McBlockState and bd[0].def_id == &"trial:test_block", "block_drops.state = 被破坏方块")
	assert_eq(bd[2], &"player_break", "block_drops.cause")
	var bg: Array = rec.get(&"break_group", [])
	assert_eq(bg.size(), 3, "break_group(pos, state, cause) 随 player_break 被咨询")
	if bg.size() == 3:
		assert_eq(bg[0], Vector3i(4, 70, 5), "break_group.pos = 被破坏格")
		assert_true(bg[1] is McBlockState and bg[2] == &"player_break", "break_group(state, cause)")
	var xr2: Array = rec.get(&"xp_reward", [])
	if xr2.size() == 2 and xr2[0] is Dictionary and (xr2[0] as Dictionary).has("block"):
		assert_true((xr2[0] as Dictionary).has("state") and (xr2[0] as Dictionary).block is Vector3i, "xp_reward 方块分支 {block, state}")
	for h in hs:
		Mc.hooks.reset(h)
	for h in sigs.keys():
		if Mc.hooks.get_hook(h).is_valid():
			assert_true(h == &"use_block" or h == &"rule", "reset 后 %s 空（包自有钩子除外）" % h)
			assert_ne(Mc.hooks.get_hook(h), sigs[h], "reset 后 %s 不再是测试钩子" % h)
	var r := Mc.recipes.smelt_result(&"minecraft:oak_log")
	assert_not_null(r, "smelt_result(oak_log) → trial:baked 配方")
	if r != null:
		assert_eq(r.result_id, &"trial:baked")
		assert_eq(r.cook_ticks, 40)
	p.hunger = 15
	p.feed(2, 1.0)
	assert_eq(p.hunger, 17, "feed(+2) 饥饿 15 → 17")
	assert_almost_eq(p.saturation, 1.0, 0.0001, "feed 饱和 +1.0")

func test_event_payload_types() -> void:
	var p := _mob_fixture()
	var e := Mc.entities.spawn(&"trial:drone", D_POS)
	assert_not_null(e)
	if e == null:
		return
	var block := Mc.blocks.state(&"trial:test_block")
	var air := _Column.Section._AIR
	var st := Mc.items.stack(&"minecraft:oak_planks", 1)
	var recipe := Mc.recipes.smelt_result(&"minecraft:oak_log")
	var got: Dictionary = {}
	var subs: Array[int] = []
	var cases: Array = [
		[&"block_edited", [Vector3i(1, 2, 3), air, block, &"player_place"],
			func(pos: Vector3i, old: McBlockState, new: McBlockState, cause: StringName) -> void:
				got[&"block_edited"] = [pos, old, new, cause]],
		[&"block_broken", [Vector3i(1, 2, 3), block, p],
			func(pos: Vector3i, state: McBlockState, who: McPlayer) -> void:
				got[&"block_broken"] = [pos, state, who]],
		[&"furnace_progress", [OVEN_POS, 0.5, 0.25],
			func(pos: Vector3i, burn: float, cook: float) -> void:
				got[&"furnace_progress"] = [pos, burn, cook]],
		[&"entity_spawned", [e], func(x: McEntity) -> void: got[&"entity_spawned"] = [x]],
		[&"entity_died", [e, &"attack"],
			func(x: McEntity, cause: StringName) -> void: got[&"entity_died"] = [x, cause]],
		[&"entity_hurt", [e, 1.0, {"kind": &"attack"}],
			func(x: McEntity, amount: float, source: Dictionary) -> void: got[&"entity_hurt"] = [x, amount, source]],
		[&"player_changed", [p, &"health"],
			func(who: McPlayer, what: StringName) -> void: got[&"player_changed"] = [who, what]],
		[&"player_died", [p], func(who: McPlayer) -> void: got[&"player_died"] = [who]],
		[&"player_respawned", [p], func(who: McPlayer) -> void: got[&"player_respawned"] = [who]],
		[&"recipe_crafted", [recipe, 2],
			func(r: McRecipe, count: int) -> void: got[&"recipe_crafted"] = [r, count]],
		[&"item_picked_up", [p, st], func(who: McPlayer, s: McStack) -> void: got[&"item_picked_up"] = [who, s]],
		[&"item_damaged", [p, st, 3],
			func(who: McPlayer, snap: McStack, dmg: int) -> void: got[&"item_damaged"] = [who, snap, dmg]],
		[&"item_broke", [p, &"minecraft:oak_planks"],
			func(who: McPlayer, item_id: StringName) -> void: got[&"item_broke"] = [who, item_id]],
		[&"world_started", [7, 1], func(sd: int, slot: int) -> void: got[&"world_started"] = [sd, slot]],
		[&"world_ended", [], func() -> void: got[&"world_ended"] = []],
		[&"tick", [5], func(n: int) -> void: got[&"tick"] = [n]],
		[&"phase_changed", [&"night", 18000],
			func(phase: StringName, t: int) -> void: got[&"phase_changed"] = [phase, t]],
		[&"explosion", [Vector3.ONE, 3.0],
			func(center: Vector3, power: float) -> void: got[&"explosion"] = [center, power]],
		[&"block_group_broken", [Vector3i(1, 2, 3), [Vector3i(1, 3, 3)], &"player_break"],
			func(origin: Vector3i, members: Array, cause: StringName) -> void:
				got[&"block_group_broken"] = [origin, members, cause]],
		[&"weather_changed", [&"rain", false],
			func(state: StringName, thunder: bool) -> void:
				got[&"weather_changed"] = [state, thunder]],
		[&"lightning_struck", [Vector3i(1, 64, 1)],
			func(pos: Vector3i) -> void:
				got[&"lightning_struck"] = [pos]],
		[&"view_changed", [p, 1],
			func(who: McPlayer, mode: int) -> void:
				got[&"view_changed"] = [who, mode]],
		[&"chat_command", [p, "/seed", {"ok": true}],
			func(sender, raw: String, result: Dictionary) -> void:
				got[&"chat_command"] = [sender, raw, result]],
		[&"gamerule_changed", [&"keepInventory", true],
			func(rname: StringName, val: Variant) -> void:
				got[&"gamerule_changed"] = [rname, val]],
		[&"player_slept", [p, Vector3i(4, 64, 4)],
			func(who: McPlayer, bed: Vector3i) -> void:
				got[&"player_slept"] = [who, bed]],
		[&"layer_changed", [&"overworld", &"nether"],
			func(from_l: StringName, to_l: StringName) -> void:
				got[&"layer_changed"] = [from_l, to_l]],
		[&"advancement_earned", [p, &"mine_wood"],
			func(who, adv_id: StringName) -> void:
				got[&"advancement_earned"] = [who, adv_id]],
		[&"vibration", [Vector3i(1, 64, 1), 13, e],
			func(pos: Vector3i, freq: int, who: McEntity) -> void:
				got[&"vibration"] = [pos, freq, who]],
		[&"save_loaded", [1], func(slot: int) -> void: got[&"save_loaded"] = [slot]],
		[&"save_saved", [1], func(slot: int) -> void: got[&"save_saved"] = [slot]],
		[&"pack_loaded", [&"trial"], func(id: StringName) -> void: got[&"pack_loaded"] = [id]],
		[&"pack_unloaded", [&"trial"], func(id: StringName) -> void: got[&"pack_unloaded"] = [id]],
	]
	assert_eq(cases.size(), McEvents.EVENTS.size(), "用例数 = EVENTS 名表（%d）" % McEvents.EVENTS.size())
	for c in cases:
		var ev: StringName = c[0]
		assert_true(McEvents.EVENTS.has(ev), "%s 在 EVENTS 名表" % ev)
		subs.append(Mc.events.on(ev, c[2]))
		Mc.events.emit(ev, c[1])
		assert_true(got.has(ev), "%s 回调被调" % ev)
		if got.has(ev):
			assert_eq((got[ev] as Array).size(), (c[1] as Array).size(), "%s 载荷元数" % ev)
	for s in subs:
		Mc.events.off(s)

func test_redstone_activate_hook_fires_on_real_power_edge() -> void:
	var loaded := Mc.packs.load(VANILLA)
	Mc.world._begin(17)
	var column = Mc.world._gen_chunk(0, 0)
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(&"minecraft:stone"))
	var cell := Vector3i(6, 64, 6)
	var lever := Vector3i(5, 64, 6)
	var placed := Mc.world.edit(cell, Mc.blocks.state(&"minecraft:tnt"), &"generation")
	placed = Mc.world.edit(lever, Mc.blocks.state(&"minecraft:lever"), &"generation") and placed
	var vanilla := Mc.hooks.get_hook(&"redstone_activate")
	var calls: Array = []
	var h := -1
	if vanilla.is_valid():
		h = Mc.hooks.set_hook(&"redstone_activate",
			func(pos: Vector3i, state: McBlockState, power: int, prev_power: int) -> bool:
				calls.append([pos, state, power, prev_power])
				return bool(vanilla.call(pos, state, power, prev_power)))
	Mc.world._notify_ready(Vector2i.ZERO)
	for i in range(4):
		Mc.clock._tick()
	var used := false
	if h > 0:
		var use_block := Mc.hooks.get_hook(&"use_block")
		used = bool(use_block.call(lever, Mc.world.get_block(lever), null, McStack.new()))
		for i in range(3):
			Mc.clock._tick()
		Mc.hooks.reset(h)
	assert_true(loaded, "vanilla 载入")
	assert_not_null(column, "空列已生成")
	assert_true(placed, "预置 TNT 与拉杆")
	assert_true(vanilla.is_valid(), "vanilla 注册了 redstone_activate")
	assert_true(used, "右键拉杆")
	assert_eq(calls.size(), 1, "上升沿恰调 1 次")
	if calls.size() == 1:
		assert_eq(calls[0][0], cell, "① pos = 反应方所在格")
		assert_true(calls[0][1] is McBlockState and (calls[0][1] as McBlockState).def_id == &"minecraft:tnt",
			"② state = 反应方当时的方块状态")
		assert_true(calls[0][2] is int and int(calls[0][2]) > 0, "③ power: int，上升沿 > 0")
		assert_true(calls[0][3] is int and int(calls[0][3]) == 0, "④ prev_power: int，首次为 0")
	assert_true(Mc.world.get_block(cell).is_air(), "链回的 vanilla 处理器在上升沿点燃 TNT")
