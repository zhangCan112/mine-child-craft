extends GutTest

const VANILLA := "res://packs/vanilla"
const BASEMENT := "res://packs/basement"
const SLOT: int = 1001
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

func before_each() -> void:
	if not Mc.packs.has(&"vanilla"):
		assert_true(Mc.packs.load(VANILLA), "vanilla 已加载")

func after_each() -> void:
	Mc.packs.unload(&"basement")
	Mc.events.off_all(self)
	Mc.world._end()
	_WorldReset.reset(self)

func _rule(name: StringName, def: Variant = null) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	assert_true(cb.is_valid(), "rule 钩子在位")
	return cb.call(name, def)

func _put_test_column() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func test_load_wraps_vanilla_without_taking_over() -> void:
	var vanilla_rule := Mc.hooks.get_hook(&"rule")
	assert_true(Mc.packs.load(BASEMENT), "basement 加载")
	assert_true(Mc.packs.has(&"basement"))
	assert_false(Mc.packs.load(BASEMENT), "重复加载 → false")
	var cb := Mc.hooks.get_hook(&"rule")
	assert_true(cb.is_valid() and cb != vanilla_rule, "rule 赢家换成 basement 的包装层")
	assert_eq(String(_rule(&"worldgen_profile", "")), "overworld", "会话外剖面仍是 overworld")
	assert_almost_eq(float(_rule(&"reach_block", -1)), 4.5, 0.001, "其余键链回 vanilla 的值表")
	assert_eq(bool(_rule(&"do_daylight_cycle", true)), true, "会话外昼夜照常")
	assert_eq(bool(_rule(&"do_weather_cycle", true)), true, "会话外天气照常")
	assert_eq(int(_rule(&"creative_double_jump_ticks", -1)), 8, "会话外双击跳跃窗口 = 8")
	assert_eq(Mc.packs.list(), [&"vanilla", &"basement"] as Array[StringName])

func test_session_toggles_rules() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	Mc.events.emit(&"basement:session_begin", [SLOT])
	assert_eq(String(_rule(&"worldgen_profile", "")), "basement", "会话期剖面 = basement")
	assert_eq(bool(_rule(&"do_daylight_cycle", true)), false, "会话期昼夜停走")
	assert_eq(bool(_rule(&"do_weather_cycle", true)), false, "会话期天气停变")
	assert_eq(int(_rule(&"creative_double_jump_ticks", -1)), 8, "步行窗口只在进场头两刻，平时仍是 8")
	assert_almost_eq(float(_rule(&"reach_block", -1)), 4.5, 0.001, "未覆盖的键照常链回 vanilla")
	Mc.events.emit(&"basement:session_end", [])
	assert_eq(String(_rule(&"worldgen_profile", "")), "overworld", "会话结束即恢复")
	assert_eq(bool(_rule(&"do_daylight_cycle", true)), true)
	assert_eq(bool(_rule(&"do_weather_cycle", true)), true)

func test_rule_wrapper_keeps_vanilla_layer_branch() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	Mc.events.emit(&"basement:session_begin", [SLOT])
	Mc.world._layer = &"nether"
	assert_eq(String(_rule(&"worldgen_profile", "")), "nether", "下界仍由 vanilla 分支返回层名")
	Mc.world._layer = &"the_end"
	assert_eq(String(_rule(&"worldgen_profile", "")), "the_end", "末地同理")
	Mc.world._layer = &"overworld"
	assert_eq(String(_rule(&"worldgen_profile", "")), "basement")
	Mc.events.emit(&"basement:session_end", [])

func test_generators_filtered_by_session() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	var before: Array = Mc.world._sorted_generators()
	assert_gt(before.size(), 2, "会话外是 vanilla 的生成器")
	for e_v: Variant in before:
		assert_ne(String((e_v[0] as RefCounted).get_meta(&"profile", "")), "basement", "会话外没有本包生成器")
	Mc.events.emit(&"basement:session_begin", [SLOT])
	var gens: Array = Mc.world._sorted_generators()
	assert_eq(gens.size(), 2, "会话期只剩本包两个生成器（实际 %d）" % gens.size())
	if gens.size() == 2:
		assert_eq(String((gens[0][0] as RefCounted).get_meta(&"profile")), "basement")
		assert_eq(String(gens[0][0].get("stage")), "terrain", "地形在前")
		assert_eq(String(gens[1][0].get("stage")), "structure", "结构在后")
		assert_false(gens[0][0] == gens[1][0], "地形与结构是两个生成器")
	Mc.events.emit(&"basement:session_end", [])
	assert_eq(Mc.world._sorted_generators().size(), before.size(), "会话结束生成器名单恢复")

func test_can_edit_blocks_below_floor_only_in_session() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	_put_test_column()
	var air := McBlockState.new()
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.events.emit(&"basement:session_begin", [SLOT])
	assert_false(Mc.world.edit(Vector3i(4, 0, 4), air, &"player_break"), "y=0 基岩挖不动")
	assert_false(Mc.world.edit(Vector3i(4, -5, 4), stone, &"player_place"), "y<0 放不了")
	assert_true(Mc.world.edit(Vector3i(4, 1, 4), air, &"player_break"), "y=1 可挖")
	assert_true(Mc.world.edit(Vector3i(4, 56, 4), air, &"player_break"), "大厅高度照常可挖")
	assert_true(Mc.world.edit(Vector3i(4, 56, 5), stone, &"player_place"), "大厅高度照常可放")
	assert_true(Mc.world.edit(Vector3i(4, 0, 4), air, &"pack"), "非玩家原因不受地板保护限制")
	Mc.events.emit(&"basement:session_end", [])
	assert_true(Mc.world.edit(Vector3i(4, 0, 4), air, &"player_break"), "会话外同样的编辑不被拦")

func test_can_spawn_denies_only_in_session() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	var def: McEntityDef = Mc.entities._defs.get(&"minecraft:pig")
	assert_not_null(def, "前置：猪的定义在")
	if def == null:
		return
	var ctx := {"chunk_count": 289, "ground": "minecraft:grass_block"}
	var cb := Mc.hooks.get_hook(&"can_spawn")
	assert_true(cb.is_valid())
	assert_true(bool(cb.call(def, Vector3(0.5, 63, 0.5), ctx)), "会话外 vanilla：猪可生成在草地上")
	Mc.events.emit(&"basement:session_begin", [SLOT])
	assert_false(bool(cb.call(def, Vector3(0.5, 63, 0.5), ctx)), "会话期一律 false")
	Mc.events.emit(&"basement:session_end", [])
	assert_true(bool(cb.call(def, Vector3(0.5, 63, 0.5), ctx)), "会话结束恢复 vanilla 判定")

func test_unload_resets_hooks_subs_and_generators() -> void:
	var vanilla_rule := Mc.hooks.get_hook(&"rule")
	var vanilla_edit := Mc.hooks.get_hook(&"can_edit")
	var vanilla_spawn := Mc.hooks.get_hook(&"can_spawn")
	assert_true(Mc.packs.load(BASEMENT))
	var entry: Variant = Mc.packs._entries.get(&"basement")
	assert_not_null(entry)
	Mc.events.emit(&"basement:session_begin", [SLOT])
	assert_true(Mc.packs.unload(&"basement"), "卸包")
	assert_false(Mc.packs.has(&"basement"))
	assert_true(Mc.hooks.get_hook(&"rule") == vanilla_rule, "rule 回到 vanilla")
	assert_true(Mc.hooks.get_hook(&"can_edit") == vanilla_edit, "can_edit 回到 vanilla")
	assert_true(Mc.hooks.get_hook(&"can_spawn") == vanilla_spawn, "can_spawn 回到 vanilla")
	assert_eq(String(vanilla_rule.call(&"worldgen_profile", "")), "overworld")
	if entry == null:
		return
	assert_false(Mc.clock.tick.is_connected(entry._on_tick), "Mc.clock.tick 已断开")
	var owners: Array = []
	for event_v: Variant in Mc.events._subs.keys():
		for s_v: Variant in Mc.events._subs[event_v]:
			var s: Dictionary = s_v
			if s.owner == entry:
				owners.append(String(event_v))
	assert_eq(owners, [], "事件总线上没有本包的订阅（实际 %s）" % [owners])
	for g_v: Variant in Mc.world._generators:
		var g: RefCounted = g_v
		assert_false(g.has_meta(&"profile") and String(g.get_meta(&"profile")) == "basement", "生成器已回滚")
	assert_false(Mc.save._fragments.has(&"basement:state"), "存档片段已回滚")
	print("BASEMENT_R11 action_reset_left=%s action_home_left=%s" % [
		InputMap.has_action("mc_basement_reset"), InputMap.has_action("mc_basement_home")])
	print("BASEMENT_R11 actions_listed=%s" % Mc.input._actions.has(&"basement_reset"))
	assert_true(InputMap.has_action("mc_basement_reset"), "R-11：卸包不摘 InputMap 里的 mc_basement_reset（残留，无监听者）")
	assert_true(InputMap.has_action("mc_basement_home"), "R-11：mc_basement_home 同样残留")

func test_home_goes_through_the_event_bus_not_the_input_signal() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	var entry: Variant = Mc.packs._entries.get(&"basement")
	assert_not_null(entry)
	if entry == null:
		return
	var owners: Array = []
	for s_v: Variant in Mc.events._subs.get(&"basement:home", []):
		owners.append((s_v as Dictionary).owner)
	assert_true(owners.has(entry), "包订阅 basement:home")
	for c_v: Variant in Mc.input.action_pressed.get_connections():
		var c: Dictionary = c_v
		assert_false((c["callable"] as Callable).get_object() == entry,
			"包不直接订阅输入信号（输入信号不看屏幕栈）")

func test_fragment_and_hotbar_defs() -> void:
	assert_true(Mc.packs.load(BASEMENT))
	var entry: Variant = Mc.packs._entries.get(&"basement")
	assert_not_null(entry)
	if entry == null:
		return
	assert_eq(entry._frag_save(), {"v": 1}, "片段存标记")
	assert_true(entry._frag_load({}, 1), "片段读档恒成功")
	var hotbar: Array = entry.HOTBAR
	assert_eq(hotbar.size(), 9, "预填 9 格")
	for id_v: Variant in hotbar:
		var id: StringName = id_v
		assert_true(Mc.items.has(id), "物品已注册 %s" % String(id))
		var def := Mc.items.get_def(id)
		assert_not_null(def.icon, "%s 有图标" % String(id))
		if def.place_block != &"":
			assert_true(Mc.blocks.has(def.place_block), "%s 的 place_block 已注册" % String(id))
	assert_eq(String(Mc.items.get_def(hotbar[0]).tool.get("type", "")), "shovel", "第 1 格是铲子")
	assert_eq(String(Mc.items.get_def(hotbar[0]).place_block), "", "铲子不是放置型物品")
	for i in range(1, hotbar.size()):
		assert_ne(String(Mc.items.get_def(hotbar[i]).place_block), "", "第 %d 格是放置型物品" % (i + 1))
