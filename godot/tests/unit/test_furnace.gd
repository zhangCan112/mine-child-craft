## test_furnace.gd — test
## 职责：票 W5-03 验收 GUT：烧炼/燃料/经验/lit 翻转/进度事件/存档/卸载（①煤+8原木②cook 保留③续烧
##   ④列卸载 → 停排 → 重载续烧 + 第二台炉可唤醒（W5 审查 R1/R3）；_ticks 帧数护栏
## interface: test_*（GUT）；夹具：load(vanilla) 先于世界（register_fragment 须在世界开始前）
## 依赖: Mc 门面、packs/vanilla、internal/chunk_column（夹具列，test_container 同款）
## 可测性: headless GUT（godot-headless.test.js 包装），判定 = 退出码 + junit
## 禁止事项: 不 start_world（夹具列 + world_started 手动派发，记票尾实测偏差）；不碰 light/hunger 文件
extends GutTest

const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const FURNACE := Vector3i(4, 71, 4)
const LOG := &"minecraft:oak_log"
const CHARCOAL := &"minecraft:charcoal"
const COAL := &"minecraft:coal"
const PLANKS := &"minecraft:oak_planks"
const IRON_ORE := &"minecraft:iron_ore"
const IRON_INGOT := &"minecraft:iron_ingot"
const SMELT_TICKS := 200  # 烧炼 200 tick（复核值 mc-canonical-behaviors-2 §6）
# 提速：本文件纯 tick 驱动（McClock 按帧计刻，判定全按 tick 数），物理帧率 60 → 240（W6 提速票）；
# 实测全量 240 tps 跑中本套件 170.5s → 42.8s 全绿（tps 只影响墙钟，不改每刻帧数 3 与判定）
const FAST_TPS := 240

# 进度事件捕获（⑦）
var _progress: Array = []
# block_edited 捕获（⑤）
var _edits: Array = []
# 订阅 id（after_each 退订——lambda 订阅泄漏会在后续测试的 edit 中带 null prop 触发）
var _subs: Array = []
# W10-01 D7：熔炉屏玩家背包区用例的夹具玩家 + 光标宿主
var _d7_player: McPlayer = null
var _d7_grab_host: Control = null


func after_each() -> void:
	Engine.physics_ticks_per_second = 60  # 复位（本文件 _boot 提到 FAST_TPS）
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	for id_v: Variant in _subs:
		Mc.events.off(int(id_v))
	_subs.clear()
	Mc.hud._close_all()
	Mc.game._current_slot = -1
	if _d7_player != null and is_instance_valid(_d7_player):
		_d7_player.free()
	_d7_player = null
	Mc.game.player = null
	await Mc.game.end_world(false)
	Mc.world._end()
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")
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


# 夹具：vanilla（先于列——register_fragment 守卫）→ 平地夹具列 → 放熔炉
func _boot() -> void:
	Engine.physics_ticks_per_second = FAST_TPS
	_remove_slot()
	assert_true(Mc.packs.load("res://packs/vanilla"), "load vanilla")
	Mc.world._end()
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	for x in range(0, 8):
		for z in range(0, 8):
			assert_true(Mc.world.edit(Vector3i(x, 70, z),
				Mc.blocks.state(&"minecraft:dirt"), &"generation"), "地板")
	assert_true(Mc.world.edit(FURNACE, Mc.blocks.state(&"minecraft:furnace"), &"pack"),
		"放熔炉")
	_progress.clear()
	_edits.clear()
	for id_v: Variant in _subs:
		Mc.events.off(int(id_v))
	_subs.clear()


func _pack() -> Object:
	return Mc.packs.get("_entries").get(&"vanilla")


func _state(pos: Vector3i) -> Dictionary:
	return (_pack().get("_furnaces") as Dictionary).get(pos, {})


func _inv() -> McInventory:
	return Mc.world.get_container(FURNACE)


func _slot(i: int, id: StringName, count: int) -> void:
	_inv().set_slot(i, Mc.items.stack(id, count))


# 精确推进 n tick + 收尾（test_container 同款）
# W5 审查 R3：帧数护栏 = 3n + 120（每 tick 3 物理帧 + 余量）——时钟停摆（pause / process_mode 变更）时 assert_lt 红，不再挂死
func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := n * 3 + 120
	var frames := 0
	while Mc.clock.tick_count < target and frames < guard:
		frames += 1
		await get_tree().physics_frame
	assert_lt(frames, guard, "_ticks(%d) 超帧数护栏（时钟停摆？）" % n)
	await get_tree().physics_frame
	await get_tree().process_frame


# ① 煤 + 8 原木：第 200 tick 出第 1 件 … 第 1600 tick 第 8 件；之后 burn 归 0、lit 翻回 false、计划刻停
func test_coal_eight_logs() -> void:
	_boot()
	_slot(0, LOG, 8)
	_slot(1, COAL, 1)
	await _ticks(SMELT_TICKS + 8)
	assert_eq(_inv().get_slot(2).item_id, CHARCOAL, "第 1 件木炭")
	assert_eq(_inv().get_slot(2).count, 1, "count 1")
	assert_true(bool(Mc.world.get_block(FURNACE).get_prop(&"lit")), "点燃 lit")
	await _ticks(SMELT_TICKS * 7 + 8)
	assert_eq(_inv().get_slot(2).count, 8, "8 件木炭")
	assert_eq(_inv().get_slot(0).count, 0, "原木耗尽")
	# 之后几 tick：burn 归 0、lit 翻回 false、计划刻停（_scheduled 不再有该炉）
	await _ticks(SMELT_TICKS + 10)
	assert_false(bool(Mc.world.get_block(FURNACE).get_prop(&"lit")), "燃尽 lit 翻回 false")
	var sched: Dictionary = _pack().get("_scheduled")
	assert_false(sched.has(FURNACE), "计划刻停")
	var clock_n: int = (Mc.clock.get("_scheduled") as Array).size()
	await _ticks(5)
	assert_eq((Mc.clock.get("_scheduled") as Array).size(), clock_n, "clock 计划刻不增")


# ② 木板(300) + 2 原木：第 1 件成；燃料尽时第 2 件 cook == 100 停
func test_planks_fuel_out_cook_kept() -> void:
	_boot()
	_slot(0, LOG, 2)
	_slot(1, PLANKS, 1)
	await _ticks(SMELT_TICKS + 8)
	assert_eq(_inv().get_slot(2).count, 1, "第 1 件成")
	# 300 tick 燃料只够再烧 100：再推 110 tick（100 烧 + 余量）→ cook 保留 100、火焰熄
	await _ticks(110)
	var cook_kept := int(_state(FURNACE).get("cook", -1))
	assert_true(cook_kept >= 99 and cook_kept <= 101, "燃料尽 cook 保留 ≈100（实测 %d）" % cook_kept)
	assert_false(bool(Mc.world.get_block(FURNACE).get_prop(&"lit")), "燃料尽熄火")
	assert_eq(_inv().get_slot(2).count, 1, "未出第 2 件")
	var sched: Dictionary = _pack().get("_scheduled")
	assert_false(sched.has(FURNACE), "燃料尽计划刻停")


# ③ 烧炼中取走输入：cook 保留、burn_left 继续 −1；放回后从原值续烧
func test_input_removed_then_restored() -> void:
	_boot()
	_slot(0, LOG, 1)
	_slot(1, COAL, 1)
	await _ticks(60)
	var cook_mid := int(_state(FURNACE).get("cook", -1))
	assert_true(cook_mid >= 55 and cook_mid <= 62, "推进到 cook ≈60（实测 %d）" % cook_mid)
	var burn_before := int(_state(FURNACE).get("burn_left", -1))
	_inv().set_slot(0, Mc.items.stack(LOG, 0))  # 取走输入（空栈）
	await _ticks(10)
	var f: Dictionary = _state(FURNACE)
	var cook_kept := int(f.get("cook", -1))
	assert_true(cook_kept >= 55 and cook_kept <= 65, "输入空 cook 保留（实测 %d）" % cook_kept)
	assert_true(int(f.get("burn_left", -1)) < burn_before, "burn_left 继续 −1")
	assert_true(int(f.get("burn_left", -1)) > 0, "火焰照烧")
	_inv().set_slot(0, Mc.items.stack(LOG, 1))  # 放回 → 唤醒续烧
	await _ticks(SMELT_TICKS - 60 + 8)
	assert_eq(_inv().get_slot(2).count, 1, "从原值续烧出货")


# ④ 输出格满 64（先点燃再填满）：停 cook（0）、火焰照烧（burn 继续 −1）
func test_output_full_flame_continues() -> void:
	_boot()
	_slot(0, LOG, 2)
	_slot(1, COAL, 1)
	await _ticks(20)
	var f: Dictionary = _state(FURNACE)
	assert_true(int(f.get("burn_left", 0)) > 0, "点燃前置")
	var cook_mid := int(f.get("cook", -1))
	assert_true(cook_mid >= 15 and cook_mid <= 20, "cook 正常推进前置（实测 %d）" % cook_mid)
	_slot(2, CHARCOAL, 64)  # 烧炼中填满输出
	await _ticks(20)
	f = _state(FURNACE)
	assert_true(int(f.get("burn_left", 0)) > 0, "火焰照烧")
	assert_true(int(f.get("burn_left", 0)) < 1580, "burn 已消耗")
	assert_eq(int(f.get("cook", -1)), cook_mid, "输出满 cook 停（保留）")
	assert_eq(_inv().get_slot(2).count, 64, "输出仍 64")


# ⑤ 点火后 1 tick 内 lit == true 且收到 block_edited(cause = pack)
func test_lit_flip_pack_edit() -> void:
	_boot()
	_subs.append(Mc.events.on(&"block_edited", func(pos: Vector3i, _o: McBlockState,
			n: McBlockState, cause: StringName) -> void:
		# get_prop 对无 lit 属性的状态回 null（bool(null) = "Nonexistent 'bool' constructor"），先判空
		if pos == FURNACE and n.get_prop(&"lit") != null:
			_edits.append([bool(n.get_prop(&"lit")), String(cause)])))
	_slot(0, LOG, 1)
	_slot(1, COAL, 1)
	await _ticks(4)
	var flipped := false
	for e_v: Variant in _edits:
		var e: Array = e_v
		if bool(e[0]) and String(e[1]) == "pack":
			flipped = true
	assert_true(flipped, "收到 lit=true 的 block_edited(cause=pack)")


# ⑥ 铁矿石 ×3 → xp ≈ 2.1；破坏 → 1 个 mc:xp_orb、value == 2（取整 1 球，M1 不拆分）
func test_xp_accumulate_and_orb_on_break() -> void:
	_boot()
	_slot(0, IRON_ORE, 3)
	_slot(1, COAL, 2)  # 2 块煤保 3 × 200 tick 供给
	await _ticks(SMELT_TICKS * 3 + 12)
	assert_eq(_inv().get_slot(2).count, 3, "3 件铁锭")
	assert_almost_eq(float(_state(FURNACE).get("xp", -1.0)), 2.1, 0.001, "xp ≈ 2.1")
	var orbs_before := _count_orbs()
	Mc.world.edit(FURNACE, McBlockState.new(), &"player_break")
	await _ticks(2)
	var orbs := _count_orbs()
	assert_eq(orbs - orbs_before, 1, "破坏掉 1 个 mc:xp_orb")
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:xp_orb":
			assert_eq(int(e.data.get("value", -1)), 2, "orb value = floor(2.1) = 2")


func _count_orbs() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:xp_orb":
			n += 1
	return n


# ⑦ furnace_progress 载荷类型化：[Vector3i, float, float] 且 ∈ [0, 1]；活跃时每刻 1 次
func test_progress_payload_typed() -> void:
	_boot()
	_subs.append(Mc.events.on(&"furnace_progress", func(pos_v: Vector3i, burn: float,
			cook: float) -> void:
		_progress.append([pos_v, burn, cook])))
	_slot(0, LOG, 1)
	_slot(1, COAL, 1)
	await _ticks(20)
	assert_true(_progress.size() >= 10, "活跃期每刻 1 次（实测 %d / 20 tick）" % _progress.size())
	for p_v: Variant in _progress:
		var p: Array = p_v
		assert_true(p[0] is Vector3i, "pos 类型")
		assert_true(p[1] is float and p[1] >= 0.0 and p[1] <= 1.0, "burn ∈ [0,1]")
		assert_true(p[2] is float and p[2] >= 0.0 and p[2] <= 1.0, "cook ∈ [0,1]")


# ⑧ 空闲熔炉无计划刻：放置 + 放燃料（无可烧物）→ clock._scheduled 不增
func test_idle_no_scheduled() -> void:
	_boot()
	var clock_n: int = (Mc.clock.get("_scheduled") as Array).size()
	_slot(1, COAL, 1)  # 只有燃料、无输入 → 不可开始
	await _ticks(6)
	assert_eq((Mc.clock.get("_scheduled") as Array).size(), clock_n, "空闲熔炉零计划刻")
	assert_false((_pack().get("_scheduled") as Dictionary).has(FURNACE), "包侧无排")


# 验收 4：存档 round-trip —— cook 120 / burn_left 900 存档 → end_world(false) → load +
# 列就绪 + world_started → 状态同值、再 80 tick 出第 1 件
func test_save_roundtrip_state() -> void:
	_boot()
	_slot(0, LOG, 2)
	_slot(1, COAL, 1)
	await _ticks(6)
	# 白盒置中段状态（120 tick 推进太慢，直接写）
	var furnaces: Dictionary = _pack().get("_furnaces")
	furnaces[FURNACE] = {"burn_left": 900, "burn_max": 1600, "cook": 120, "xp": 0.0}
	Mc.game._current_slot = 1
	assert_true(await Mc.save.save(1), "save 完成")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	assert_true(Mc.save.load(1), "load(1)")
	var col = Mc.world._column_at(Vector2i.ZERO)
	assert_not_null(col, "存档列回载")
	if col != null and col.state < _Column._GENERATED:
		col.state = _Column._GENERATED
	# 夹具无 start_world → 手动派发 world_started（真机由 McGame 派发；实测偏差记票尾）
	Mc.events.emit(&"world_started", [1, 1])
	var f: Dictionary = _state(FURNACE)
	assert_eq(int(f.get("burn_left", -1)), 900, "burn_left 恢复")
	assert_eq(int(f.get("burn_max", -1)), 1600, "burn_max 恢复")
	assert_eq(int(f.get("cook", -1)), 120, "cook 恢复")
	await _ticks(80 + 6)
	assert_eq(_inv().get_slot(2).count, 1, "再 80 tick 出第 1 件")


# 验收 5：卸载 → 无计划刻、不唤醒不翻转；再 load 配方恢复（T7 口径）
func test_unload_no_schedule_then_reload() -> void:
	_boot()
	_slot(0, LOG, 1)
	_slot(1, COAL, 1)
	await _ticks(10)
	assert_true((_pack().get("_scheduled") as Dictionary).has(FURNACE), "燃烧中前置")
	assert_eq((Mc.clock.get("_scheduled") as Array).size(), 1, "clock 恰 1 计划刻")
	assert_true(Mc.packs.unload(&"vanilla"), "unload vanilla")
	assert_eq((Mc.clock.get("_scheduled") as Array).size(), 0, "卸载后无该包计划刻")
	# 卸包后（def 已回滚，get_container → null）：无监听、无唤醒、lit 停在原值（true 不再变）
	var lit_before := bool(Mc.world.get_block(FURNACE).get_prop(&"lit"))
	await _ticks(6)
	assert_eq(bool(Mc.world.get_block(FURNACE).get_prop(&"lit")), lit_before, "无包逻辑 lit 不变")
	assert_null(Mc.recipes.smelt_result(LOG), "smelt_result 已随包回滚")
	assert_eq(Mc.recipes.fuel_ticks(COAL), 0, "fuel_ticks 已随包回滚")
	Mc.world._end()  # register_fragment 须在世界开始前（清夹具列再 load，T7 口径）
	assert_true(Mc.packs.load("res://packs/vanilla"), "再 load")
	assert_eq(Mc.recipes.smelt_result(LOG).result_id, CHARCOAL, "配方恢复")
	assert_eq(Mc.recipes.fuel_ticks(COAL), 1600, "燃料表恢复")


# W5 审查 R1 / R3 回归：列卸载（get_container → null）→ 停排 + _ticking 复位 + 状态保留 → 列回表 + chunk_ready →
# 续烧出件；同会话第二台炉仍可唤醒（R1 之前 _ticking 在早退处不复位 → 四个唤醒源全哑，全会话熔炉哑火）
func test_column_unload_then_reload_resumes() -> void:
	_boot()
	_slot(0, LOG, 1)
	_slot(1, COAL, 1)
	await _ticks(20)
	var pack := _pack()
	assert_true((pack.get("_scheduled") as Dictionary).has(FURNACE), "燃烧中前置")
	var cook_before := int(_state(FURNACE).get("cook", -1))
	var col = Mc.world._column_at(Vector2i.ZERO)
	Mc.world._drop_column(Vector2i.ZERO)  # 模拟流式卸载：列出表 → get_container 回 null
	await _ticks(3)
	assert_false((pack.get("_scheduled") as Dictionary).has(FURNACE), "列卸载 → 停排")
	assert_false(bool(pack.get("_ticking")), "早退复位 _ticking（R1）")
	assert_eq(int(_state(FURNACE).get("cook", -1)), cook_before, "状态保留：cook 不动")
	assert_true(int(_state(FURNACE).get("burn_left", 0)) > 0, "状态保留：burn_left 未清")
	assert_eq(_inv(), null, "前置：列卸载期 get_container 为 null")
	# 重载：列回表 + chunk_ready 唤醒 → 从保留的 cook 续烧 → 出第 1 件
	Mc.world._put_column(Vector2i.ZERO, col)
	Mc.world._notify_ready(Vector2i.ZERO)
	await _ticks(SMELT_TICKS + 8)
	assert_eq(_inv().get_slot(2).count, 1, "重载后续烧出件（cook 从 %d 续）" % cook_before)
	# 同会话第二台炉仍可唤醒
	var f2 := FURNACE + Vector3i(2, 0, 0)
	assert_true(Mc.world.edit(f2, Mc.blocks.state(&"minecraft:furnace"), &"pack"), "放第二台炉")
	var inv2: McInventory = Mc.world.get_container(f2)
	assert_not_null(inv2, "第二台容器")
	if inv2 != null:
		inv2.set_slot(0, Mc.items.stack(LOG, 1))
		inv2.set_slot(1, Mc.items.stack(COAL, 1))
		await _ticks(20)
		assert_true((pack.get("_scheduled") as Dictionary).has(f2), "第二台炉可唤醒（_ticking 不卡死）")


# ===== W10-01 D7：熔炉屏玩家背包区 =====

# D7 夹具：_boot + 夹具玩家（Mc.game.player）+ 光标视图（prefab 宿主，test_inventory_screen 同款）
func _d7_boot() -> McPlayer:
	_boot()
	_d7_player = McPlayer.new()
	add_child(_d7_player)
	_d7_player.global_position = Vector3(0.5, 70, 0.5)
	Mc.game.player = _d7_player
	if GrabbedItemStackView.get_instance() == null:
		_d7_grab_host = Control.new()
		add_child(_d7_grab_host)
		var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
		_d7_grab_host.add_child(grabbed)
		await get_tree().process_frame
	return _d7_player


func _d7_open() -> Control:
	var screen: Control = Mc.hud._open_screen(&"furnace", _inv(), FURNACE)
	assert_not_null(screen, "开熔炉屏")
	await get_tree().process_frame
	await get_tree().process_frame
	return screen


# ① 开屏 → InventoryView.get_instances() 含 Main / Hotbar；hud_furnace._player_inv == player.inventory
func test_d7_screen_binds_player_inventory() -> void:
	var p := await _d7_boot()
	var screen := await _d7_open()
	var names: Array = []
	for v in InventoryView.get_instances():
		names.append(String(v.name))
	assert_true(names.has("Main"), "InventoryView 实例含 Main")
	assert_true(names.has("Hotbar"), "InventoryView 实例含 Hotbar")
	assert_eq(screen.get("_player_inv"), p.inventory, "_player_inv = player.inventory")
	assert_eq((screen.get_node("Main") as InventoryView).inventory.width, 9, "Main 桥 9 列")
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud.close(screen)


# ② Shift 三向：Main（煤）→ Fuel；Main（原木）→ Input；Fuel → 回 Main 首空；Output → Main
func test_d7_quick_transfer_three_way() -> void:
	var p := await _d7_boot()
	var screen := await _d7_open()
	var main: InventoryView = screen.get_node("Main")
	var fuel: InventoryView = screen.get_node("Fuel")
	var output: InventoryView = screen.get_node("Output")
	# 煤 ×16 在背包槽 9（Main 视图 (0,0)）→ Shift → Fuel
	p.inventory.set_slot(9, Mc.items.stack(COAL, 16))
	await get_tree().process_frame
	var cv: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_ne(cv, null, "Main (0,0) 煤视图就位")
	var ret: ItemStack = main._quick_transfer_anywhere(cv, null, false)
	assert_eq(ret, null, "煤转移成功")
	assert_eq(_inv().get_slot(1).item_id, COAL, "煤进 Fuel 槽 1")
	assert_eq(_inv().get_slot(1).count, 16, "Fuel count 16")
	assert_true(p.inventory.get_slot(9).is_empty(), "Main 槽（背包 9）空")
	# 原木 ×1 回到槽 9（已空）→ Shift → Input
	p.inventory.set_slot(9, Mc.items.stack(LOG, 1))
	await get_tree().process_frame
	var lv: ItemStackView = main.get_item_view_at_position(0, 0)
	var ret2: ItemStack = main._quick_transfer_anywhere(lv, null, false)
	assert_eq(ret2, null, "原木转移成功")
	assert_eq(_inv().get_slot(0).item_id, LOG, "原木进 Input 槽 0")
	assert_true(p.inventory.get_slot(9).is_empty(), "原木槽空")
	# Shift 点 Fuel（煤 16）→ 回 Main 首空 = 背包槽 9
	var fv: ItemStackView = fuel.get_item_view_at_position(0, 0)
	assert_ne(fv, null, "Fuel 视图就位")
	var ret3: ItemStack = fuel._quick_transfer_anywhere(fv, null, false)
	assert_eq(ret3, null, "Fuel 转移成功")
	assert_eq(p.inventory.get_slot(9).item_id, COAL, "煤回 Main 首空（背包 9）")
	assert_eq(p.inventory.get_slot(9).count, 16, "煤 16 回包")
	assert_true(_inv().get_slot(1).is_empty(), "Fuel 槽空")
	# Shift 点 Output（木炭 3）→ Main（槽 9 已占 → 首空 = 背包槽 10）
	_inv().set_slot(2, Mc.items.stack(CHARCOAL, 3))
	await get_tree().process_frame
	var ov: ItemStackView = output.get_item_view_at_position(0, 0)
	assert_ne(ov, null, "Output 视图就位")
	var ret4: ItemStack = output._quick_transfer_anywhere(ov, null, false)
	assert_eq(ret4, null, "Output 转移成功")
	assert_eq(p.inventory.get_slot(10).item_id, CHARCOAL, "木炭回 Main（背包 10）")
	assert_eq(p.inventory.get_slot(10).count, 3, "木炭 3")
	assert_true(_inv().get_slot(2).is_empty(), "Output 槽空")
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud.close(screen)


# ③ 关屏：光标回包 + 玩家背包桥接退订（changed.is_connected 假）+ 桥表清空
func test_d7_close_returns_and_unbinds() -> void:
	var p := await _d7_boot()
	var screen := await _d7_open()
	var main: InventoryView = screen.get_node("Main")
	var bridge: Inventory = main.inventory
	var bridges: Array = screen.get("_bridges")  # 引用持有：关屏后 screen 释放，数组仍可查长
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	gi.grab(ItemStack.new(preload("res://mc_engine/internal/hud/item_type_cache.gd").shared()
		.type_for(COAL), 4, {"mc_data": {}}))
	Mc.hud.close(screen)
	await get_tree().process_frame
	assert_eq(p.inventory.count_of(COAL), 4, "光标栈回包 → 背包煤 4")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标清空")
	assert_false(p.inventory.changed.is_connected(Callable(bridge, "_on_src_changed")),
		"玩家背包桥接退订（changed 无回调）")
	assert_null(bridge.get("_src"), "桥已解源")
	assert_eq(bridges.size(), 0, "桥表已清")
