extends GutTest

const _Adv := preload("res://mc_engine/internal/advancements_stats.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const OAK := &"minecraft:oak_log"
const SEED: int = 11
const SLOT: int = 4

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")
	Mc.hud.set_skin(&"java_desktop")

func after_each() -> void:
	_WorldReset.reset_all(self, true)
	_Cache.shared().clear()

func _begin_with_floor() -> McPlayer:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(&"minecraft:stone"))
	return FX.make_player(self, Vector3(4.5, 65, 4.5))

func _break_log() -> void:
	var pos := Vector3i(5, 64, 5)
	Mc.world.edit(pos, Mc.blocks.state(OAK), &"player_place")
	Mc.clock._tick()
	Mc.world.edit(pos, McBlockState.new(), &"player_break")
	Mc.clock._tick()

func test_live_world_counts_break_craft_kill_and_unlocks_in_order() -> void:
	var p := _begin_with_floor()
	var earned: Array = []
	var watch := Mc.events.on(&"advancement_earned", func(who, id: StringName) -> void:
		earned.append([who, id]))
	assert_false(_Adv.has_advancement(&"mine_wood"), "开局无进度")
	assert_eq(_Adv.get_stat(&"mined", OAK), 0, "开局统计为 0")
	_break_log()
	assert_eq(_Adv.get_stat(&"mined", OAK), 1, "实机挖掘橡木：mined/oak_log 计 1")
	assert_true(_Adv.has_advancement(&"mine_wood"), "mine_wood 自动解锁")
	assert_eq(earned, [[p, &"mine_wood"]], "advancement_earned 载荷 = [玩家, mine_wood]")
	assert_false(_Adv.has_advancement(&"craft_table"), "未合成前 craft_table 未解锁")
	var screen: Control = Mc.hud._open_screen(&"crafting", p)
	assert_not_null(screen, "打开合成屏")
	await get_tree().process_frame
	var craft_view: InventoryView = screen.get_node("Craft")
	var grid: Array = [0, 1, 3, 4] if craft_view.inventory.width == 3 else [0, 1, 2, 3]
	for i in grid:
		screen._craft.set_slot(i, Mc.items.stack(&"minecraft:oak_planks", 1))
	await get_tree().process_frame
	assert_eq(screen.shift_craft_all(), 1, "Shift 合成工作台 1 次")
	Mc.hud.close(screen)
	assert_eq(p.inventory.count_of(&"minecraft:crafting_table"), 1, "背包得到工作台")
	assert_eq(_Adv.get_stat(&"crafted", &"minecraft:crafting_table"), 1, "实机合成：crafted/crafting_table 计 1")
	assert_true(_Adv.has_advancement(&"craft_table"), "父进度已解锁 → craft_table 自动解锁")
	assert_eq(earned.size(), 2, "第二次 advancement_earned")
	assert_eq(earned[1], [p, &"craft_table"], "载荷 = [玩家, craft_table]")
	var zombie: McEntity = Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 65, 6.5), {})
	assert_not_null(zombie, "刷出僵尸")
	assert_false(_Adv.has_advancement(&"monster_hunter"), "击杀前 monster_hunter 未解锁")
	assert_true(zombie.damage(999.0, {"kind": &"attack", "attacker": p}), "玩家击杀僵尸")
	assert_eq(_Adv.get_stat(&"killed", &"minecraft:zombie"), 1, "实机击杀：killed/zombie 计 1")
	assert_true(_Adv.has_advancement(&"monster_hunter"), "monster_hunter 自动解锁")
	assert_eq(earned.size(), 3, "第三次 advancement_earned")
	assert_eq(earned[2], [p, &"monster_hunter"], "击杀进度载荷带击杀玩家")
	Mc.events.emit(&"entity_died", [zombie, &"attack"])
	assert_eq(earned.size(), 3, "已解锁进度不重复发事件")
	assert_eq(_Adv.earned_list(), [&"mine_wood", &"craft_table", &"monster_hunter"] as Array[StringName],
		"解锁序 = 事件发生序")
	Mc.events.off(watch)

func test_no_world_no_binding_and_double_begin_binds_once() -> void:
	var oak := Mc.blocks.state(OAK)
	Mc.events.emit(&"block_broken", [Vector3i(1, 2, 3), oak, null])
	assert_eq(_Adv.get_stat(&"mined", OAK), 0, "未开局不绑定：事件不入账")
	Mc.world._begin(SEED)
	Mc.world._begin(SEED)
	Mc.events.emit(&"block_broken", [Vector3i(1, 2, 3), oak, null])
	assert_eq(_Adv.get_stat(&"mined", OAK), 1, "重复 _begin 不重复绑定：只计 1 次")

func test_end_unbinds_and_save_load_restores_progress_and_rebinds() -> void:
	_begin_with_floor()
	_break_log()
	assert_true(_Adv.has_advancement(&"mine_wood"), "存档前 mine_wood 已解锁")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "存档")
	Mc.world._end()
	assert_eq(_Adv.earned_list().size(), 0, "world 结束后进度态清空")
	var oak := Mc.blocks.state(OAK)
	Mc.events.emit(&"block_broken", [Vector3i(1, 2, 3), oak, null])
	assert_eq(_Adv.get_stat(&"mined", OAK), 0, "world 结束后已解绑：不再计数")
	assert_true(Mc.save.load(SLOT), "读档")
	assert_true(_Adv.has_advancement(&"mine_wood"), "读档恢复解锁态")
	assert_eq(_Adv.get_stat(&"mined", OAK), 1, "读档恢复统计")
	Mc.events.emit(&"block_broken", [Vector3i(1, 2, 3), oak, null])
	assert_eq(_Adv.get_stat(&"mined", OAK), 2, "读档开局后重新绑定：继续计数")
