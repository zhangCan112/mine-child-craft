## test_play_scene.gd — test
## 职责：W4-06 验收 1 headless 冒烟六项 —— app/play.tscn 全链：走 ≥2 格 / 挖出掉落 / 放置 /
##       E 开物品栏 + ESC 回捕获 / HUD 常驻在树 / end_world(true) → world_ended + 存档 + 重进
## interface: test_play_scene_smoke_six()（六项顺序串行，实测值 print "PLAY_SMOKE ..."）
## 依赖: Mc 门面、app/play.tscn、vanilla 包（半径经 ProjectSettings 压 3 缩短进场）
## 可测性: headless GUT；等玩家就绪 process_frame 循环上限 1800 帧（仅测试内允许，票契约 5）
## 禁止事项: 不改引擎 / HUD 组件；夹具清理按 plan §4.6（release / off_all / end_world / 删槽）
extends GutTest

const VANILLA := "res://packs/vanilla"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _play: Node = null
var _world_ended := false


func before_all() -> void:
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 3)  # 进场提速（同 hud_shot play 口径）
	Mc.game.player = null  # 前序套件残留的已释放玩家体会让 _wait_player 提前返回


func after_all() -> void:
	# 票 R1-04 ⑭：ProjectSettings 是进程级——不还原则 Mc.game._default_radius() 对后续套件恒 3
	# （test_pause_settings「0 → 缺省（桌面 10）」实测 3；play_scene → day_one_loop 天光红同疑）；project.godot 原本未定义该键 → clear
	ProjectSettings.clear("mc/world/view_radius_chunks")


func before_each() -> void:
	if not Mc.packs.has(&"vanilla"):
		assert_true(Mc.packs.load(VANILLA))
	assert_true(Mc.save.delete(1))
	_world_ended = false
	_play = load("res://app/play.tscn").instantiate()
	add_child_autofree(_play)
	assert_true(await _wait_player(), "play 场景 → 玩家就绪")


func after_each() -> void:
	for act in [&"mc_forward", &"mc_attack", &"mc_use", &"mc_inventory", &"mc_pause"]:
		Input.action_release(act)
	Mc.events.off_all(self)
	await Mc.game.end_world(false)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Mc.save.delete(1)
	Mc.packs.unload(&"vanilla")
	# 票 R1-04 ⑱：end_world 不清实体（② 挖出的 mc:item 掉落物留在 Mc.entities）⇒ 紧随的 test_death_respawn「掉 5 个 mc:item」
	# 数到 6；原分桶下后随 test_save（reset_all 清实体）碰巧不红 → 本套件自理清场
	_WorldReset.reset(self)


# 等玩家就绪：process_frame 循环上限 1800 帧（票契约 5）
func _wait_player() -> bool:
	var n := 0
	while n < 1800 and Mc.game.player == null:
		n += 1
		await get_tree().process_frame
	return Mc.game.player != null


# 推进 n tick = 3n 物理帧 + 1 process 收尾（plan §4.5 帧序）
func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame


# 动作一帧（InputEventAction 经 parse_input_event，同 test_inventory_screen 口径）
func _tap_action(act: StringName) -> void:
	var ev := InputEventAction.new()
	ev.action = act
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().physics_frame
	var ev2 := InputEventAction.new()
	ev2.action = act
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await get_tree().physics_frame


# 六项顺序串行（一个世界内完成，减少全量进场次数）
func test_play_scene_smoke_six() -> void:
	var p: McPlayer = Mc.game.player
	assert_true(p != null, "① 前置：玩家在树")
	# ① 走：mc_forward 推进 30 tick → 水平位移 ≥ 2.0 格
	await _ticks(10)  # 落地稳定
	var p0: Vector3 = p.global_position
	Input.action_press(&"mc_forward")
	await _ticks(30)
	Input.action_release(&"mc_forward")
	var d: Vector3 = p.global_position - p0
	var horiz := Vector2(d.x, d.z).length()
	assert_gt(horiz, 2.0, "① 走 30 tick 水平位移 ≥ 2.0")
	print("PLAY_SMOKE walk=%.3f blocks/30ticks" % horiz)
	# ② 挖：镜头朝下按住 mc_attack → 脚下格变空气（≤ 60 tick）→ 掉落 mc:item
	var foot := Vector3i(int(floorf(p.global_position.x)), int(floorf(p.global_position.y)) - 1,
		int(floorf(p.global_position.z)))
	assert_false(Mc.world.get_block(foot).is_air(), "② 前置：脚下格非空气")
	p._camera.rotation.x = -PI / 2
	var n0 := _count_items()
	Input.action_press(&"mc_attack")
	var dig := 0
	while dig < 60 and not Mc.world.get_block(foot).is_air():
		dig += 1
		await _ticks(1)
	Input.action_release(&"mc_attack")
	await _ticks(1)
	assert_true(Mc.world.get_block(foot).is_air(), "② 脚下格变空气（≤ 60 tick）")
	assert_eq(_count_items(), n0 + 1, "② 掉落 mc:item + 1")
	print("PLAY_SMOKE dig=%d ticks" % dig)
	# ③ 放：给木板 → 镜头微俯 → mc_use → 目标格非空气 + 手持 −1
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 5))
	var slot := -1
	for i in range(9):
		if p.inventory.get_slot(i).item_id == &"minecraft:oak_planks":
			slot = i
			break
	assert_true(slot >= 0, "③ 前置：木板入快捷栏")
	p.selected_slot = slot
	p._camera.rotation.x = -0.55
	var hit := p.look_target()
	assert_true(hit != null and hit.hit_kind == &"block", "③ 前置：准星命中地形")
	var place: Vector3i = hit.block_pos + Vector3i(int(hit.normal.x), int(hit.normal.y),
		int(hit.normal.z))
	var placed := false
	for i in range(12):
		if not Mc.world.get_block(place).is_air():
			break
		Input.action_press(&"mc_use")
		await get_tree().physics_frame
		Input.action_release(&"mc_use")
		await get_tree().process_frame
		if Mc.world.get_block(place).is_air():
			p._try_use(p.look_target())  # 兜底（同 test_inventory_screen ⑨ 口径）
			await get_tree().process_frame
	placed = not Mc.world.get_block(place).is_air()
	assert_true(placed, "③ 目标格非空气")
	assert_eq(p.inventory.get_slot(slot).count, 4, "③ 手持 5 → 4")
	p._camera.rotation.x = 0.0
	# ④ 开物品栏：mc_inventory → 栈顶 inventory；mc_pause → 栈空 + 指针回捕获
	await _tap_action(&"mc_inventory")
	await get_tree().process_frame
	var stack: Array = Mc.hud.get("_stack")
	assert_true(stack.size() > 0, "④ 物品栏入栈")
	assert_eq(stack.back().screen_id, &"inventory", "④ 栈顶 screen_id = inventory")
	await _tap_action(&"mc_pause")
	await get_tree().process_frame
	assert_eq((Mc.hud.get("_stack") as Array).size(), 0, "④ ESC → 栈空")
	assert_false(Mc.hud.get("_blocked"), "④ 输入阻断解除")
	# 偏差（记票尾实测）：headless DisplayServer 不持鼠标模式 → Input.mouse_mode 恒读 VISIBLE(0)；
	# 捕获断言只在非 headless 跑（桌面 / Web 实机清单覆盖）
	if DisplayServer.get_name() != "headless":
		assert_eq(Input.mouse_mode, Input.MOUSE_MODE_CAPTURED, "④ 指针回捕获")
	# ⑤ HUD 在树：常驻 hotbar / health / hunger 非 null 且 visible
	var residents: Dictionary = Mc.hud.get("_residents")
	for id in [&"hotbar", &"health", &"hunger"]:
		var node: Control = residents.get(id)
		assert_true(node != null and is_instance_valid(node) and node.visible,
			"⑤ 常驻 %s 在树且可见" % String(id))
	# ⑥ 保存并退出：world_ended 回执 + 存档在 → 重进玩家就绪
	Mc.events.on(&"world_ended", func() -> void: _world_ended = true)
	await Mc.game.end_world(true)
	assert_true(_world_ended, "⑥ world_ended 回执")
	assert_true(Mc.save.has(1), "⑥ 槽 1 存档在")
	_play._enter()
	assert_true(await _wait_player(), "⑥ Enter 重进 → 玩家重新就绪")
	print("PLAY_SMOKE reenter=ok world_ended=true save_slot1=true")


func _count_items() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			n += 1
	return n
