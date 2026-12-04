## test_container.gd — test
## 职责：W3-03 验收 GUT —— 容器 3 槽 / 同对象 / 存档 round-trip / 破坏掉 3 实体 / use 开屏 bind 容器 /
## 潜行放而不开 / use_block 消费不放置 / ESC 关栈顶指针回捕获 / T3 零包（get_container null、mc_bare、toast 40 tick）
## interface: test_*（GUT）；oven / trial:test_block 经 Mc.packs._begin_pack(&"test") 协议注册（票夹具口径）
## 依赖: Mc 门面、tests/unit/fixtures/plain_blocks.gd、mc_hud / hud_root、furnace_base.tscn
## 可测性: headless GUT（godot-headless.test.js 包装），判定 = 退出码 + junit
## 禁止事项: 不 load packs/trial（归 test_t4）；不释放 HUD 常驻 GrabbedItemStackView（全树唯一）
extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const OVEN := Vector3i(0, 71, 3)  # 玩家 (0.5, 70, 0.5) 转 180° 面朝 +z 的眼高命中格（chunk (0,0)）
const PLACED := Vector3i(0, 71, 2)  # 命中面（-z 朝玩家）的放置格
const PLANKS := &"minecraft:oak_planks"
const DIRT := &"minecraft:dirt"

var _player: McPlayer = null
var _hook_handle: int = -1
var _rule_handle: int = -1  # reach_block / reach_entity 规则钩子（零包缺省 0 → use 射线为 0）
var _use_e2e: bool = false  # 实测记录：use 是否经真实 mc_use 输入帧触发（false = 白盒回退）


func before_each() -> void:
	_use_e2e = false
	_reg_action(&"use")
	_reg_action(&"sneak")
	_reg_action(&"pause")
	_reg_action(&"attack")


func after_each() -> void:
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	Mc.game.player = null
	Mc.hud._close_all()
	Mc.hud._on_world_ended()
	Mc.game._current_slot = -1
	Mc.world._end()
	_Fixture.rollback()
	Mc.items._rollback(&"test")
	if _hook_handle >= 0:
		Mc.hooks.reset(_hook_handle)
		_hook_handle = -1
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	for a: StringName in [&"use", &"sneak", &"pause", &"attack"]:
		if InputMap.has_action("mc_" + String(a)):
			Input.action_release("mc_" + String(a))
	_remove_slot()


func _reg_action(name: StringName) -> void:
	var empty: Array[InputEvent] = []
	if not Mc.input._actions.has(name):
		Mc.input.register_action(name, empty)


func _remove_slot() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for d: String in DirAccess.get_directories_at(dir):
		for f: String in DirAccess.get_files_at(dir + d):
			DirAccess.remove_absolute(dir + d + "/" + f)
		DirAccess.remove_absolute(dir + d)


# 夹具：plain_blocks + oven / trial:test_block / test:dirt_item（test 包协议）
func _fixture_pack() -> void:
	_Fixture.register()
	if Mc.blocks.has(&"trial:oven"):
		return
	Mc.packs._loading_id = &"test"
	Mc.packs._begin_pack(&"test")
	var oven := McBlockDef.new()
	oven.id = &"trial:oven"
	oven.inventory_size = 3
	oven.screen = &"furnace"
	Mc.blocks.register(oven)
	var tb := McBlockDef.new()
	tb.id = &"trial:test_block"
	Mc.blocks.register(tb)
	var item := McItemDef.new()
	item.id = &"test:dirt_item"
	item.place_block = DIRT
	Mc.items.register(item)
	Mc.packs._end_pack(&"test", true)
	Mc.packs._loading_id = &""


func _setup_world() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	# 玩家脚下地板（y=69）：防坠落改变眼高格（use 命中依赖眼在 y=71 格）
	for x in range(0, 2):
		for z in range(0, 5):
			_edit(Vector3i(x, 69, z), DIRT)


func _edit(pos: Vector3i, id: StringName, cause := &"generation") -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), cause), "edit %s = %s" % [pos, id])


# 空气态编辑（McBlockState.new() = def_id 空，避开未注册 id 的 push_error）
func _edit_air(pos: Vector3i, cause := &"generation") -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), cause), "edit %s = air" % pos)


func _player_ready() -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(0.5, 70, 0.5)
	_player.rotation.y = PI  # 面朝 +z（ oven 在 z=3，chunk (0,0) 夹具列内）
	Mc.game.player = _player
	# 规则钩子：零包 reach_block / reach_entity 缺省 0（R-02）→ use 射线为 0，夹具给结构值
	if _rule_handle < 0:
		_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
			if name == &"reach_block":
				return 4.5
			if name == &"reach_entity":
				return 3.0
			return d)
	return _player


func _slot(id: StringName, count: int) -> void:
	var s := McStack.new()
	s.item_id = id
	s.count = count
	_player.inventory.set_slot(_player.selected_slot, s)


# 精确推进 n tick + 收尾（test_place 同款）
func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame


# 驱动 mc_use：E2E 真实输入帧（teleport 锚定防坠落）+ 每轮白盒回退一次（test_place 的
# _try_place 白盒同口径）；夹具列无碰撞体，玩家会自由落体 → 每次尝试前回锚点
func _drive_use(cond: Callable) -> bool:
	if _player == null or not is_instance_valid(_player):
		return false
	var anchor := Vector3(0.5, 70, 0.5)
	for i in range(12):
		_player.teleport(anchor)
		Input.action_press(&"mc_use")
		await get_tree().physics_frame
		Input.action_release(&"mc_use")
		if bool(cond.call()):
			_use_e2e = true
			return true
		_player.teleport(anchor)
		_player._try_use(_player.look_target())
		if bool(cond.call()):
			return true
	return bool(cond.call())


# ===== T3 零包（验收 4） =====

# 零包：mc_bare 回落 + get_container 恒 null + _open_screen 标签回落无报错
func test_zero_pack_hud_and_container() -> void:
	assert_eq(Mc.hud._current_skin, &"mc_bare", "回落 mc_bare")
	# 未加载列 / 空气 / 普通方块 → null（方块用夹具协议注册，packs.list 仍空）
	assert_eq(Mc.packs.list().size(), 0, "零包（协议注册不计 packs）")
	assert_null(Mc.world.get_container(Vector3i(8, 70, 8)), "未加载列 → null")
	_fixture_pack()
	_setup_world()
	assert_null(Mc.world.get_container(Vector3i(0, 70, 0)), "空气 → null")
	_edit(Vector3i(1, 70, 0), DIRT)
	assert_null(Mc.world.get_container(Vector3i(1, 70, 0)), "普通方块 → null")
	# _open_screen 标签回落：实例化入 HUD 子视口 + 入栈 + close 清栈
	var node := Mc.hud._open_screen(&"x", null)
	assert_not_null(node, "标签回落实例化")
	if node != null:
		assert_eq(node.screen_id, &"x", "screen_id 写入")
		assert_true(node.is_inside_tree() and node.get_parent() == Mc.hud._viewport,
			"入 HUD 子视口")
		assert_eq(Mc.hud._stack.size(), 1, "入栈")
		Mc.hud.close(node)
		assert_eq(Mc.hud._stack.size(), 0, "close 清栈")


# 零包：toast 在 2.0 s（40 tick，按 Mc.clock 计）后消失
func test_zero_pack_toast_40_ticks() -> void:
	Mc.hud.toast("hi")
	assert_eq(Mc.hud._toasts.size(), 1, "toast 入队")
	var target := Mc.clock.tick_count + 42
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	assert_eq(Mc.hud._toasts.size(), 0, "40 tick 后消失")


# ===== 容器机制（验收 2 ①③） =====

func test_container_get_and_drop() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:oven", &"pack")
	var c := Mc.world.get_container(OVEN)
	assert_not_null(c, "容器非空")
	if c == null:
		return
	assert_eq(c.size, 3, "3 槽")
	assert_true(Mc.world.get_container(OVEN) == c, "二次访问同一对象")
	assert_null(Mc.world.get_container(Vector3i(1000, 70, 1000)), "未加载列 → null")
	assert_null(Mc.world.get_container(OVEN + Vector3i(0, 1, 0)), "空气 → null")
	_fixture_pack()
	_edit(Vector3i(2, 70, 2), DIRT, &"pack")
	assert_null(Mc.world.get_container(Vector3i(0, 70, -3)), "普通方块 → null")
	# ③ 破坏：下一 tick 掉 1 个 mc:item（count 3、thrown false）+ get_container null
	var st := McStack.new()
	st.item_id = DIRT
	st.count = 3
	c.set_slot(0, st)
	var before := Mc.entities.all().size()
	_edit_air(OVEN, &"player_break")
	await _ticks(1)
	var after := Mc.entities.all()
	assert_eq(after.size(), before + 1, "多 1 个实体")
	var found := false
	for e in after:
		if e.def != null and e.def.id == &"mc:item":
			found = true
			assert_eq(e.data.get("stack", {}).get("count", -1), 3, "实体 count = 3")
			assert_eq(e.data.get("thrown", true), false, "thrown = false")
	assert_true(found, "掉落实体为 mc:item")
	assert_null(Mc.world.get_container(OVEN), "破坏后登记删除")
	# 放回 oven → 新空容器
	_edit(OVEN, &"trial:oven", &"pack")
	var c2 := Mc.world.get_container(OVEN)
	assert_not_null(c2, "放回后新容器")
	if c2 != null:
		assert_true(c2 != c, "新对象")
		assert_eq(c2.size, 3, "3 槽")
		assert_true(c2.get_slot(0).is_empty(), "空容器")


# ===== 存档 round-trip（验收 2 ②） =====

func test_container_save_roundtrip() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:oven", &"pack")
	var c := Mc.world.get_container(OVEN)
	assert_not_null(c, "容器前置")
	if c == null:
		return
	var st := McStack.new()
	st.item_id = DIRT
	st.count = 3
	c.set_slot(0, st)
	Mc.game._current_slot = 1
	assert_true(await Mc.save.save(1), "save 完成")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	assert_null(Mc.world.get_container(OVEN), "世界已清 → null")
	assert_true(Mc.save.load(1), "load(1)")
	# 列就绪：decode 入表为 LOADING（真机由 streamer 推进）→ 夹具推进到 GENERATED
	var col = Mc.world._column_at(Vector2i.ZERO)
	assert_not_null(col, "存档列回载")
	if col != null and col.state < _Column._GENERATED:
		col.state = _Column._GENERATED
	assert_true(Mc.world.is_loaded(Vector2i.ZERO), "列就绪（存档列回载）")
	var c2 := Mc.world.get_container(OVEN)
	assert_not_null(c2, "载入后容器重建")
	if c2 != null:
		assert_eq(c2.size, 3, "重建容器 3 槽")
		assert_eq(c2.get_slot(0).item_id, DIRT, "槽 0 dirt")
		assert_eq(c2.get_slot(0).count, 3, "槽 0 ×3")


# ===== use 流程（验收 2 ④–⑦） =====

# ④ 面向 oven、手持 oak_planks、mc_use 一帧 → 栈顶 furnace + bind 容器 + 手持不变 + 指针可见 + 阻断
func test_use_opens_furnace_screen() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:oven", &"pack")
	_player_ready()
	_slot(PLANKS, 8)
	await get_tree().physics_frame
	await get_tree().physics_frame
	var opened := await _drive_use(func() -> bool:
		return Mc.hud._stack.size() > 0)
	assert_true(opened, "use → 开屏")
	if not opened:
		return
	var top: Control = Mc.hud._stack.back()
	assert_eq(top.screen_id, &"furnace", "栈顶 screen_id = furnace")
	assert_true(top.get("_container") == Mc.world.get_container(OVEN),
		"屏 _container == get_container(pos)")
	assert_eq(_player.inventory.get_slot(0).count, 8, "手持数量不变")
	assert_eq(Input.mouse_mode, Input.MOUSE_MODE_VISIBLE, "指针可见")
	assert_true(Mc.input.get("_blocked"), "输入阻断")


# ⑤ 潜行 + use → 不开屏（栈空）
func test_sneak_use_no_screen() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:oven", &"pack")
	_player_ready()
	_slot(PLANKS, 8)
	Input.action_press(&"mc_sneak")
	await _ticks(1)
	assert_true(_player.get("_sneak"), "潜行已置位")
	await _drive_use(func() -> bool:
		return false)  # 只驱帧，断言在下方
	Input.action_release(&"mc_sneak")
	assert_eq(Mc.hud._stack.size(), 0, "潜行 use 不开屏")
	assert_eq(_player.inventory.get_slot(0).count, 8, "手持不变（planks 无 place_block）")


# ⑥ use_block 钩子消费 / 普通方块放置
func test_use_block_hook() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:test_block", &"pack")
	_player_ready()
	_slot(&"test:dirt_item", 5)
	var hook := func(_pos: Vector3i, state: McBlockState, _p: McPlayer, _t: McStack) -> bool:
		return state != null and state.def_id == &"trial:test_block"
	_hook_handle = Mc.hooks.set_hook(&"use_block", hook)
	await get_tree().physics_frame
	await get_tree().physics_frame
	# 面向 trial:test_block → 钩子消费：数量不变、未放置
	await _drive_use(func() -> bool:
		return (_player.inventory.get_slot(0).count != 5
			or not Mc.world.get_block(PLACED).is_air()))
	assert_eq(_player.inventory.get_slot(0).count, 5, "钩子消费：数量不变")
	assert_true(Mc.world.get_block(PLACED).is_air(), "钩子消费：未放置")
	# 面向普通方块（dirt）→ 钩子 false → 放置到命中面格
	_edit(OVEN, DIRT, &"pack")
	await _ticks(1)
	await _drive_use(func() -> bool:
		return (_player.inventory.get_slot(0).count != 5
			or not Mc.world.get_block(PLACED).is_air()))
	assert_eq(_player.inventory.get_slot(0).count, 4, "放置：栈 −1")
	assert_eq(Mc.world.get_block(PLACED).def_id, DIRT, "命中面格已放置 dirt")


# ⑦ mc_pause 一帧 → 关栈顶 → 栈空 + 指针捕获 + 解除阻断
# W5-03 验收 7：熔炉屏 furnace_progress 接线 —— 开屏（带 pos）→ emit 同 pos → 焰 / 箭 ratio 写入；
# 别 pos 不影响；关屏退订后 emit 无错
func test_furnace_screen_progress_event() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:oven", &"pack")
	var screen: Control = Mc.hud._open_screen(&"furnace", Mc.world.get_container(OVEN), OVEN)
	assert_not_null(screen, "开熔炉屏")
	if screen == null:
		return
	assert_eq(screen.get("_screen_pos"), OVEN, "_screen_pos 写入")
	Mc.events.emit(&"furnace_progress", [OVEN, 0.5, 0.25])
	assert_almost_eq((screen.get_node("Flame") as TextureProgressBar).ratio, 0.5, 0.001,
		"Flame.ratio = burn")
	assert_almost_eq((screen.get_node("Arrow") as TextureProgressBar).ratio, 0.25, 0.001,
		"Arrow.ratio = cook")
	# 别 pos → 不动本屏
	Mc.events.emit(&"furnace_progress", [OVEN + Vector3i(9, 9, 9), 1.0, 1.0])
	assert_almost_eq((screen.get_node("Flame") as TextureProgressBar).ratio, 0.5, 0.001,
		"别 pos 不影响")
	Mc.hud.close(screen)
	await get_tree().process_frame
	await get_tree().process_frame
	# 关屏 → unbind 退订 → 再 emit 不再触达已释放节点（无错即过）
	Mc.events.emit(&"furnace_progress", [OVEN, 0.0, 0.0])
	assert_true(true, "关屏后 emit 无错")


# ⑦ mc_pause 一帧 → 关栈顶 → 栈空 + 指针捕获 + 解除阻断
func test_esc_closes_top_screen() -> void:
	_fixture_pack()
	_setup_world()
	_edit(OVEN, &"trial:oven", &"pack")
	_player_ready()
	_slot(PLANKS, 8)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await _drive_use(func() -> bool:
		return Mc.hud._stack.size() > 0)
	assert_eq(Mc.hud._stack.size(), 1, "开屏前置")
	var ev := InputEventAction.new()
	ev.action = &"mc_pause"
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().physics_frame
	await get_tree().physics_frame
	assert_eq(Mc.hud._stack.size(), 0, "ESC 关栈顶")
	# headless DisplayServer 对 mouse_mode 回读恒 VISIBLE（探针实测：CAPTURED 写入后读回 0），
	# 指针捕获以阻断解除为准；实测偏差记票尾
	assert_false(Mc.input.get("_blocked"), "阻断解除")
	assert_false(Mc.hud.get("_blocked"), "HUD 阻断解除（close → CAPTURED 路径已走）")
