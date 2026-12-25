extends GutTest

const VANILLA := "res://packs/vanilla"
const BASEMENT := "res://packs/basement"
const SLOT: int = 1001
const SEED: int = 1001
const SPAWN := Vector3(0.5, 56, 0.5)
const BRICK := "minecraft:stone_bricks"
const BRICK_STAIRS := "minecraft:stone_brick_stairs"
const PLANKS := "minecraft:oak_planks"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const HOTBAR: Array[StringName] = [
	&"minecraft:iron_shovel", &"minecraft:oak_planks", &"minecraft:cobblestone",
	&"minecraft:stone_bricks", &"minecraft:glass", &"minecraft:glowstone",
	&"minecraft:white_wool", &"minecraft:yellow_wool", &"minecraft:oak_stairs",
]

func before_all() -> void:
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 2)

func after_all() -> void:
	ProjectSettings.clear("mc/world/view_radius_chunks")

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA) or Mc.packs.has(&"vanilla"), "vanilla 已加载")
	assert_true(Mc.packs.load(BASEMENT), "basement 加载")
	assert_true(Mc.save.delete(SLOT), "槽 1001 清空")

func after_each() -> void:
	for act in [&"mc_forward", &"mc_attack", &"mc_use", &"mc_jump"]:
		Input.action_release(act)
	Mc.events.off_all(self)
	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		await Mc.game.end_world(false)
	Mc.save.delete(SLOT)
	Mc.packs.unload(&"basement")
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset(self)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Engine.physics_ticks_per_second = 60
	Engine.max_physics_steps_per_frame = 8

func _enter() -> bool:
	Mc.events.emit(&"basement:session_begin", [SLOT])
	var ok: bool = await Mc.game.start_world({"seed": SEED, "save_slot": SLOT, "game_mode": "creative",
		"view_radius": 2, "ready_radius": 2})
	if ok:
		await _ticks(4)
	return ok

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _wait_until(cond: Callable, max_ticks: int) -> bool:
	for i in range(max_ticks):
		if bool(cond.call()):
			return true
		await _ticks(1)
	return bool(cond.call())

func _clock_ticks(n: int) -> void:
	for i in range(n):
		await Mc.clock.tick

func _at(pos: Vector3i, id: String, props: Dictionary = {}, tag := "") -> void:
	var st: McBlockState = Mc.world.get_block(pos)
	var tag_text := "%s%s" % [pos, ("" if tag.is_empty() else " " + tag)]
	assert_eq(String(st.def_id), id, tag_text)
	for k: Variant in props:
		assert_eq(String(st.props.get(k, "")), String(props[k]), "%s 属性 %s" % [tag_text, k])

func _air(pos: Vector3i, tag := "") -> void:
	assert_true(Mc.world.get_block(pos).is_air(), "%s 应为空气%s" % [pos, ("" if tag.is_empty() else " " + tag)])

func test_world_layout_matches_spec() -> void:
	assert_true(await _enter(), "进世界")
	_at(Vector3i(30, 62, 30), "minecraft:grass_block", {}, "平地草")
	_at(Vector3i(30, 61, 30), "minecraft:dirt")
	_at(Vector3i(30, 59, 30), "minecraft:dirt")
	_at(Vector3i(30, 58, 30), "minecraft:stone")
	_at(Vector3i(30, 1, 30), "minecraft:stone")
	_at(Vector3i(30, 0, 30), "minecraft:bedrock", {}, "y=0 基岩")
	_at(Vector3i(30, -1, 30), "minecraft:stone")
	_at(Vector3i(30, -64, 30), "minecraft:bedrock")
	_at(Vector3i(-30, 62, -30), "minecraft:grass_block")
	_at(Vector3i(-21, 54, -17), BRICK, {}, "外壳")
	_at(Vector3i(22, 61, 18), BRICK, {}, "外壳")
	_at(Vector3i(-20, 58, 0), BRICK, {}, "西墙")
	_at(Vector3i(21, 58, 0), BRICK, {}, "东墙")
	_at(Vector3i(5, 58, -16), BRICK, {}, "北墙")
	_at(Vector3i(5, 58, 17), BRICK, {}, "南墙")
	_at(Vector3i(0, 61, 0), BRICK, {}, "天花板")
	_at(Vector3i(0, 62, 0), "minecraft:grass_block", {}, "天花板正上方就是草地")
	for p in [Vector3i(0, 57, 0), Vector3i(0, 60, 0), Vector3i(-10, 58, 5), Vector3i(15, 57, -10),
			Vector3i(15, 58, 10), Vector3i(19, 60, 15), Vector3i(-18, 60, -14)]:
		_air(p, "内腔")
	_at(Vector3i(0, 55, 0), "minecraft:white_wool", {}, "棋盘")
	_at(Vector3i(1, 55, 1), "minecraft:white_wool")
	_at(Vector3i(1, 55, 0), "minecraft:terracotta")
	_at(Vector3i(0, 55, 1), "minecraft:terracotta")
	_at(Vector3i(-10, 55, 0), PLANKS, {}, "客厅木地板")
	_at(Vector3i(10, 55, -10), BRICK, {}, "石砖地面")
	_at(Vector3i(-11, 58, -8), "minecraft:cobblestone", {}, "立柱")
	_at(Vector3i(12, 60, 8), "minecraft:cobblestone", {}, "立柱")
	_at(Vector3i(0, 61, -1), "minecraft:glowstone", {}, "顶灯")
	_at(Vector3i(-18, 61, -13), "minecraft:glowstone")
	_at(Vector3i(18, 61, 11), "minecraft:glowstone")
	_at(Vector3i(3, 61, 2), BRICK, {}, "灯与灯之间仍是石砖")
	_at(Vector3i(-18, 56, 0), "minecraft:white_wool", {}, "沙发坐面")
	_at(Vector3i(-19, 57, 0), "minecraft:yellow_wool", {}, "沙发靠背")
	_at(Vector3i(-14, 56, 0), "minecraft:oak_slab", {}, "茶几")
	_at(Vector3i(-8, 57, 0), "minecraft:coal_block", {}, "电视")
	_at(Vector3i(-12, 56, 2), "minecraft:red_carpet", {}, "客厅地毯")
	_at(Vector3i(16, 56, -12), "minecraft:red_bed", {"facing": "west"}, "红床脚")
	_at(Vector3i(15, 56, -12), "minecraft:red_bed", {"facing": "west", "half": "head"}, "红床头")
	_at(Vector3i(16, 56, -6), "minecraft:yellow_bed", {"facing": "west"}, "黄床脚")
	_at(Vector3i(14, 56, -12), PLANKS, {}, "床头柜")
	_at(Vector3i(14, 57, -12), "minecraft:torch", {}, "床头灯")
	_at(Vector3i(20, 57, -10), PLANKS, {}, "衣柜")
	_at(Vector3i(10, 56, -10), "minecraft:red_carpet", {}, "卧室地毯")
	_at(Vector3i(-15, 56, -15), "minecraft:bookshelf", {}, "书架")
	_at(Vector3i(-15, 57, -15), "minecraft:bookshelf")
	_at(Vector3i(-19, 56, -12), "minecraft:bookshelf", {}, "西墙书架")
	_at(Vector3i(-16, 56, -10), PLANKS, {}, "书桌")
	_at(Vector3i(-16, 57, -10), "minecraft:torch", {}, "台灯")
	_at(Vector3i(-15, 56, -9), "minecraft:oak_stairs", {"facing": "south"}, "书桌椅")
	_at(Vector3i(-12, 56, -9), "minecraft:oak_stairs", {"facing": "south"}, "书桌椅")
	_at(Vector3i(-9, 56, -14), "minecraft:crafting_table", {}, "书房工作台")
	_at(Vector3i(9, 56, 16), "minecraft:smooth_stone", {}, "厨台")
	_at(Vector3i(10, 56, 16), "minecraft:furnace", {}, "熔炉朝北（缺省朝向）")
	_at(Vector3i(13, 56, 16), "minecraft:crafting_table", {}, "厨房工作台")
	_at(Vector3i(16, 56, 16), "minecraft:chest", {}, "箱子")
	_at(Vector3i(16, 56, 11), PLANKS, {}, "餐桌")
	_at(Vector3i(16, 56, 9), "minecraft:oak_stairs", {}, "餐椅北（缺省朝向）")
	_at(Vector3i(16, 56, 13), "minecraft:oak_stairs", {"facing": "south"}, "餐椅南")
	_at(Vector3i(14, 56, 11), "minecraft:oak_stairs", {"facing": "west"}, "餐椅西")
	_at(Vector3i(18, 56, 11), "minecraft:oak_stairs", {"facing": "east"}, "餐椅东")
	_air(Vector3i(0, 56, -17), "北门洞")
	_air(Vector3i(0, 60, -16), "北门洞")
	_at(Vector3i(0, 61, -17), BRICK, {}, "北门洞顶")
	_at(Vector3i(0, 56, -18), BRICK_STAIRS, {}, "北阶梯第 1 级（缺省朝向）")
	_at(Vector3i(1, 58, -20), BRICK_STAIRS, {}, "北阶梯第 3 级")
	_at(Vector3i(0, 62, -24), BRICK_STAIRS, {}, "北阶梯第 7 级")
	_air(Vector3i(0, 57, -18), "北阶梯净空")
	_air(Vector3i(0, 62, -23), "北阶梯净空")
	_air(Vector3i(0, 63, -24), "北阶梯出口")
	_at(Vector3i(0, 55, -20), BRICK, {}, "阶梯下方填实")
	_at(Vector3i(0, 56, -20), BRICK, {}, "阶梯下方填实")
	_at(Vector3i(0, 57, -20), BRICK, {}, "阶梯下方填实")
	_at(Vector3i(-2, 58, -20), BRICK, {}, "阶梯侧墙")
	_at(Vector3i(2, 58, -20), BRICK, {}, "阶梯侧墙")
	_at(Vector3i(0, 62, -25), "minecraft:grass_block", {}, "阶梯口外是草地")
	_air(Vector3i(0, 56, 17), "南门洞")
	_air(Vector3i(1, 60, 18), "南门洞")
	_at(Vector3i(0, 56, 19), BRICK_STAIRS, {"facing": "south"}, "南阶梯第 1 级")
	_at(Vector3i(1, 62, 25), BRICK_STAIRS, {"facing": "south"}, "南阶梯第 7 级")
	_air(Vector3i(0, 63, 25), "南阶梯出口")
	_at(Vector3i(-1, 58, 21), BRICK, {}, "南阶梯侧墙")
	_at(Vector3i(2, 58, 21), BRICK, {}, "南阶梯侧墙")
	assert_eq(String(Mc.world.get_biome(Vector3i(30, 62, 30))), "minecraft:plains", "群系 = plains")
	await _ticks(40)
	_at(Vector3i(14, 57, -12), "minecraft:torch", {}, "R-1：推进 40 刻火把还在")
	_at(Vector3i(-16, 57, -10), "minecraft:torch", {}, "R-1：推进 40 刻火把还在")
	_at(Vector3i(-12, 56, 2), "minecraft:red_carpet", {}, "R-1：地毯还在")
	_at(Vector3i(16, 56, -12), "minecraft:red_bed", {"facing": "west"}, "R-1：床还在")
	_at(Vector3i(16, 56, 9), "minecraft:oak_stairs", {}, "R-1：椅子还在")
	_air(Vector3i(0, 57, 0), "R-1：大厅内腔没被重盖")
	_at(Vector3i(0, 62, -24), BRICK_STAIRS, {}, "R-1：阶梯没被地形重盖")

func test_spawn_is_walking_at_hall_center() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	assert_not_null(p)
	if p == null:
		return
	var engine_spawn: Vector3 = Mc.game._find_spawn(Vector3(0.5, 0, 0.5), 3)
	assert_almost_eq(engine_spawn.x, 8.5, 0.01, "R-2：引擎出生搜索命中 (8.5, 63, 8.5)")
	assert_almost_eq(engine_spawn.y, 63.0, 0.01, "R-2：y = 63")
	assert_almost_eq(engine_spawn.z, 8.5, 0.01)
	assert_almost_eq(p.global_position.x, SPAWN.x, 0.01, "出生在大厅正中")
	assert_almost_eq(p.global_position.y, SPAWN.y, 0.01, "出生在大厅正中")
	assert_almost_eq(p.global_position.z, SPAWN.z, 0.01, "出生在大厅正中")
	assert_almost_eq(p.rotation.y, 0.0, 0.001, "面朝北")
	await _ticks(10)
	assert_almost_eq(p.global_position.y, 56.0, 0.01, "R-9：传送后脚下有碰撞")
	assert_false(p._flying, "步行进场")
	assert_eq(String(p.get_meta(&"game_mode", "")), "creative", "进场即创造")
	var tod: int = Mc.clock.time_of_day
	assert_eq(tod, 6000, "正午")
	await _ticks(60)
	assert_eq(Mc.clock.time_of_day, tod, "永远白天")
	for i in range(HOTBAR.size()):
		assert_eq(p.inventory.get_slot(i).item_id, HOTBAR[i], "新档预填第 %d 格" % (i + 1))
	assert_eq(p.inventory.get_slot(0).count, 1, "铲子 1 把")
	assert_eq(p.inventory.get_slot(1).count, 64, "方块一组")
	await _ticks(200)
	var report: Array = []
	for e in Mc.entities.all():
		if e.def != null:
			report.append("%s(%s)" % [String(e.def.id), String(e.def.category)])
	print("entities after 270 ticks: %s" % [" ".join(report)])
	for category in [&"hostile", &"passive", &"aquatic", &"ambient"]:
		assert_eq(Mc.entities.count_in(category), 0, "没有 %s 生物（实际在场：%s）" % [String(category), " ".join(report)])
	var cow: McEntity = Mc.entities.spawn(&"minecraft:cow", p.global_position + Vector3(3, 0, 0))
	assert_not_null(cow, "前置：直接 spawn 一头牛")
	if cow != null:
		assert_true(cow._dead, "绕过 can_spawn 的直接生成也被立即清掉")
		assert_eq(Mc.entities.count_in(&"passive"), 0)

func test_loaded_flight_state_falls_back_to_walking() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	p._flying = true
	assert_true(await Mc.save.save(SLOT), "存档")
	await Mc.game.end_world(false)
	assert_true(await _enter(), "读档重进")
	p = Mc.game.player
	assert_not_null(p)
	if p == null:
		return
	assert_false(p._flying, "R-8：读档恢复的飞行态落回步行")
	await _ticks(10)
	assert_almost_eq(p.global_position.y, 56.0, 0.01, "站在大厅地板上")

func test_creative_cannot_break_bedrock() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	for y in [1, 2, 3]:
		assert_true(Mc.world.edit(Vector3i(30, y, 30), McBlockState.new(), &"pack"))
	p.teleport(Vector3(30.5, 1.0, 30.5))
	p._camera.rotation.x = -PI / 2
	await _ticks(2)
	Input.action_press(&"mc_attack")
	await _ticks(60)
	Input.action_release(&"mc_attack")
	await _ticks(2)
	assert_eq(String(Mc.world.get_block(Vector3i(30, 0, 30)).def_id), "minecraft:bedrock",
		"R-3：创造模式按住攻击 60 刻，基岩还在")
	p.teleport(SPAWN)
	p._camera.rotation.x = -PI / 2
	await _ticks(2)
	Input.action_press(&"mc_attack")
	await _wait_until(func() -> bool: return Mc.world.get_block(Vector3i(0, 55, 0)).is_air(), 60)
	Input.action_release(&"mc_attack")
	assert_true(Mc.world.get_block(Vector3i(0, 55, 0)).is_air(), "大厅地板创造瞬破照常")
	assert_true(Mc.world.edit(Vector3i(0, 55, 0), Mc.blocks.state(&"minecraft:white_wool"), &"player_place"),
		"地板高度放置放行")

func test_north_staircase_walkable_without_jumping() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	p.teleport(Vector3(0.5, 56, -13.5))
	p.rotation.y = 0.0
	p._camera.rotation.x = 0.0
	await _ticks(2)
	var top := 56.0
	Input.action_press(&"mc_forward")
	for i in range(240):
		await _ticks(1)
		top = maxf(top, p.global_position.y)
	Input.action_release(&"mc_forward")
	print("north_stairs top_y=%.2f end=%s" % [top, p.global_position])
	assert_gte(top, 62.9, "R-5：不跳就能走上北阶梯到地面（最高 y=%.2f）" % top)
	assert_lt(p.global_position.z, -25.0, "已经走出阶梯口")
	assert_almost_eq(p.global_position.y, 63.0, 0.05, "站在草地上")
	p.rotation.y = PI
	p._camera.rotation.x = 0.0
	p.teleport(Vector3(0.5, 63, -26.5))
	await _ticks(2)
	Input.action_press(&"mc_forward")
	var reached := await _wait_until(func() -> bool: return p.global_position.z > -15.0, 240)
	Input.action_release(&"mc_forward")
	print("south_walk yaw=%.2f end=%s" % [p.rotation.y, p.global_position])
	assert_true(reached, "从地面走回大厅（实际 %s）" % p.global_position)
	assert_almost_eq(p.global_position.y, 56.0, 0.05, "回到大厅地面")

func test_edits_autosave_and_survive_reload() -> void:
	assert_true(await _enter(), "进世界")
	var saved: Array = []
	var failed: Array = []
	Mc.events.on(&"save_saved", func(slot: int) -> void: saved.append(slot))
	Mc.events.on(&"mc:save_failed", func(slot: int, kind: StringName) -> void: failed.append([slot, kind]))
	var glow := Mc.blocks.state(&"minecraft:glowstone")
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, glow, &"player_place"))
	assert_false(Mc.save.has(SLOT), "刚进世界还没有存档")
	await _ticks(99)
	assert_false(Mc.save.has(SLOT), "去抖 100 刻：99 刻时还没存")
	await _wait_until(func() -> bool: return Mc.save.has(SLOT), 40)
	assert_true(Mc.save.has(SLOT), "最后一次改动后约 5 秒自动落盘")
	assert_true(saved.has(SLOT), "发了 save_saved")
	for i in range(30):
		Mc.world.edit(Vector3i(6 + i % 5, 56 + int(i / 5.0), 5), glow, &"player_place")
		await _ticks(10)
	assert_eq(saved.size(), 1, "连续编辑的 300 刻里不再落盘（实际 %d 次）" % saved.size())
	await _ticks(110)
	assert_eq(failed, [], "R-4：连续编辑 30 秒没有 save_failed")
	assert_eq(saved.size(), 2, "停手 100 刻后落盘一次（实际 %d 次）" % saved.size())
	await Mc.game.end_world(false)
	assert_true(await _enter(), "读档重进")
	assert_eq(String(Mc.world.get_block(mark).def_id), "minecraft:glowstone", "改动读回")
	assert_eq(String(Mc.world.get_block(Vector3i(8, 57, 5)).def_id), "minecraft:glowstone", "后段的改动也在")
	var p: McPlayer = Mc.game.player
	assert_eq(p.inventory.get_slot(0).item_id, HOTBAR[0], "快捷栏随存档回来")

func test_prefill_only_on_fresh_slot_and_reset_is_pristine() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, Mc.blocks.state(&"minecraft:glowstone"), &"player_place"))
	assert_true(Mc.world.edit(Vector3i(14, 57, -12), McBlockState.new(), &"player_break"))
	p.inventory.set_slot(0, McStack.new())
	assert_true(await Mc.save.save(SLOT), "存档")
	await Mc.game.end_world(false)
	assert_true(await _enter(), "读档重进")
	p = Mc.game.player
	assert_eq(String(Mc.world.get_block(mark).def_id), "minecraft:glowstone", "改动还在")
	assert_true(Mc.world.get_block(Vector3i(14, 57, -12)).is_air(), "拆掉的灯还在拆掉状态")
	assert_true(p.inventory.get_slot(0).is_empty(), "旧档不重新预填")
	await Mc.game.end_world(false)
	assert_true(Mc.save.delete(SLOT), "删档")
	assert_true(await _enter(), "重开")
	p = Mc.game.player
	assert_true(Mc.world.get_block(mark).is_air(), "重置后改动消失")
	assert_eq(String(Mc.world.get_block(Vector3i(14, 57, -12)).def_id), "minecraft:torch", "重置后灯回到原位")
	assert_eq(p.inventory.get_slot(0).item_id, HOTBAR[0], "重置后快捷栏回到预填")

func test_falling_out_returns_home() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	p.teleport(Vector3(300.5, -70.0, 300.5))
	var back := await _wait_until(func() -> bool:
		return is_instance_valid(p) and p.global_position.distance_to(SPAWN) < 0.05, 400)
	assert_true(back, "掉出世界后回到出生点（实际 %s）" % p.global_position)
	assert_false(Mc.packs._entries[&"basement"]._homing, "回家流程已收尾")

func test_home_action_returns_to_spawn() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	p.teleport(Vector3(12.5, 56, 10.5))
	p.rotation.y = 1.25
	await _ticks(2)
	Mc.events.emit(&"basement:home", [])
	var back := await _wait_until(func() -> bool:
		return p.global_position.distance_to(SPAWN) < 0.05, 120)
	assert_true(back, "回家动作后站在出生点（实际 %s）" % p.global_position)
	assert_almost_eq(p.rotation.y, 0.0, 0.001, "朝向归北")

func test_home_returns_from_other_layer() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	assert_true(Mc.world.switch_layer(&"basement_test"), "切到别的层")
	assert_eq(Mc.world.current_layer(), &"basement_test")
	Mc.events.emit(&"basement:home", [])
	var back := await _wait_until(func() -> bool:
		return Mc.world.current_layer() == &"overworld" and is_instance_valid(p) \
			and p.global_position.distance_to(SPAWN) < 0.05, 400)
	var where: Vector3 = p.global_position if is_instance_valid(p) else Vector3.INF
	assert_true(back, "别的层按回家也回到主世界大厅（层 %s，位置 %s）" % [Mc.world.current_layer(), where])

func test_hall_is_lit_enough() -> void:
	assert_true(await _enter(), "进世界")
	await _ticks(20)
	var samples := {
		"出生点": Vector3i(0, 57, 0), "客厅": Vector3i(-13, 57, 1), "卧室": Vector3i(10, 58, -10),
		"书房": Vector3i(-14, 58, -12), "厨房": Vector3i(12, 58, 12), "西北角": Vector3i(-18, 58, -14),
		"东北角": Vector3i(19, 58, -14), "西南角": Vector3i(-18, 58, 15), "东南角": Vector3i(19, 58, 15),
	}
	var report: Array = []
	for name_v: Variant in samples:
		var lvl: int = Mc.world.get_block_light(samples[name_v])
		report.append("%s=%d" % [name_v, lvl])
		assert_gte(lvl, 6, "R-18：%s 亮度 %d" % [name_v, lvl])
	print("block_light " + " ".join(report))

func test_rule_wrapper_disables_vanilla_fast_table() -> void:
	assert_false(_Rule._fast_on, "包装层在位时 vanilla 的规则快表不启用（CAP-50）")
	assert_true(Mc.packs.unload(&"basement"), "卸包")
	assert_true(_Rule._fast_on, "卸包后快表恢复")
	assert_true(Mc.packs.load(BASEMENT), "包重新加载")
	assert_false(_Rule._fast_on)
	assert_false(_SpawnEngine._vanilla_fast, "包装层在位时刷怪引擎的 vanilla 快路径同样不启用")
	assert_true(Mc.packs.unload(&"basement"), "再卸包")
	assert_true(_SpawnEngine._vanilla_fast, "卸包后刷怪快路径恢复")

func test_autosave_waits_for_a_pause_in_editing() -> void:
	assert_true(await _enter(), "进世界")
	var saved: Array = []
	Mc.events.on(&"save_saved", func(_slot: int) -> void: saved.append(int(Mc.clock.tick_count)))
	var glow := Mc.blocks.state(&"minecraft:glowstone")
	var t0 := int(Mc.clock.tick_count)
	Mc.world.edit(Vector3i(5, 56, 5), glow, &"player_place")
	await _clock_ticks(60)
	Mc.world.edit(Vector3i(5, 57, 5), glow, &"player_place")
	await _clock_ticks(45)
	assert_eq(saved, [], "最后一笔之后 45 刻还没存（实际 %s）" % [saved])
	await _clock_ticks(80)
	assert_eq(saved.size(), 1, "停手 100 刻后恰好存了一次（实际 %d 次，时刻 %s，第一笔在 %d）" % [saved.size(), saved, t0])
	assert_gte(int(saved[0]) - t0, 150, "从最后一笔算起，不是从第一笔算起")

func test_autosave_still_saves_during_long_continuous_editing() -> void:
	assert_true(await _enter(), "进世界")
	var saved: Array = []
	Mc.events.on(&"save_saved", func(_slot: int) -> void: saved.append(int(Mc.clock.tick_count)))
	Engine.physics_ticks_per_second = 1920
	Engine.max_physics_steps_per_frame = 64
	var glow := Mc.blocks.state(&"minecraft:glowstone")
	var t0 := int(Mc.clock.tick_count)
	var i := 0
	while int(Mc.clock.tick_count) - t0 < 1500 and saved.is_empty():
		Mc.world.edit(Vector3i(i % 10, 70, int(i / 10.0)), glow, &"player_place")
		i += 1
		await _clock_ticks(20)
	Engine.physics_ticks_per_second = 60
	Engine.max_physics_steps_per_frame = 8
	assert_false(saved.is_empty(), "一直在改也要存：第一笔之后 600 刻内落盘一次")
	if not saved.is_empty():
		assert_lt(int(saved[0]) - t0, 700, "落盘发生在上限附近（实际第 %d 刻）" % (int(saved[0]) - t0))

func test_home_interrupted_by_world_end_leaves_no_pending_wait() -> void:
	assert_true(await _enter(), "进世界")
	var p: McPlayer = Mc.game.player
	if p == null:
		return
	p.teleport(Vector3(400.5, 63.0, 400.5))
	var unloaded := await _wait_until(func() -> bool: return not Mc.world.is_loaded(Vector2i.ZERO), 200)
	assert_true(unloaded, "前置：大厅那一列已卸载")
	Mc.events.emit(&"basement:home", [])
	await get_tree().process_frame
	await Mc.game.end_world(false)
	await _clock_ticks(3)
	assert_true(Mc.world._ready_waiters.is_empty(),
		"世界结束后没有留下没人解的等待（实际 %s）" % [Mc.world._ready_waiters.keys()])
