## test_held_item.gd — test
## 职责：W4-03 验收 1 GUT —— held_item 三态显示（空手 Arm / 方块 BlockCube / 物品 ItemSprite）、
## 选中格立即换、attack → 6 tick 挥手回位、暂停冻结、player_place 新挥手；R3-01 按住 attack 续挥
## interface: test_*（GUT）；before_all 起 vanilla 世界，after_all 收场（同 test_hud_components 口径）
## 依赖: Mc 门面、packs/vanilla、internal/{rule_defaults, held_item}
## 可测性: headless GUT（godot-headless.test.js 包装）；无渲染 → 只断状态 / 变换，不抓图
## 禁止事项: 不 load packs/trial；不释放 GrabbedItemStackView；不用墙钟
extends GutTest

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"

var _player: McPlayer = null
var _held: Control = null


func before_all() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")
	_held = Mc.hud._residents.get(&"held_item")
	assert_not_null(_held, "held_item 常驻实例化")
	if not Mc.input._actions.has(&"attack"):
		var empty: Array[InputEvent] = []
		Mc.input.register_action(&"attack", empty)  # McInput.action_pressed 只发已注册动作


func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud._current_skin = &"mc_bare"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	for a: StringName in [&"attack"]:
		if InputMap.has_action("mc_" + String(a)):
			Input.action_release("mc_" + String(a))


func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < 3000:
		guard += 1
		await get_tree().physics_frame
	if guard >= 3000:
		print("HELD_DBG _ticks STALL target=", target, " tick=", Mc.clock.tick_count,
			" paused=", Mc.game.is_paused())
	await get_tree().physics_frame
	await get_tree().process_frame


func _slot(i: int, id: StringName, count := 1) -> void:
	var st := McStack.new()
	st.item_id = id
	st.count = count
	_player.inventory.set_slot(i, st)
	_player.selected_slot = i
	_player.inventory.changed.emit()


func _arm() -> MeshInstance3D:
	return _held.get_node("Viewport/Hand/Arm") as MeshInstance3D


func _sprite() -> Sprite3D:
	return _held.get_node("Viewport/Hand/ItemSprite") as Sprite3D


func _cube() -> MeshInstance3D:
	return _held.get_node("Viewport/Hand/BlockCube") as MeshInstance3D


func _cube_tex() -> Texture2D:
	var mesh := _cube().mesh as BoxMesh
	var mat := mesh.material as StandardMaterial3D
	return mat.albedo_texture


# ① 三态 + 选中格立即换
func test_held_modes() -> void:
	_slot(0, &"")
	_held._refresh()
	assert_true(_arm().visible, "空手 → Arm 可见")
	assert_false(_cube().visible and _sprite().visible, "空手 → 其余隐藏")
	_slot(0, PLANKS, 37)
	_held._refresh()
	assert_true(_cube().visible, "place_block → BlockCube")
	assert_false(_arm().visible and _sprite().visible, "BlockCube 独占")
	assert_eq(_cube_tex(), Mc.items.get_def(PLANKS).icon, "albedo_texture == def.icon")
	_slot(0, STICK, 12)
	_held._refresh()
	assert_true(_sprite().visible, "非方块物品 → ItemSprite")
	assert_eq(_sprite().texture, Mc.items.get_def(STICK).icon, "ItemSprite.texture = icon")
	# 切 selected_slot → 立即换（inventory.changed 之外的 stats_changed 路径同效）
	_slot(0, &"")
	_slot(1, PLANKS, 5)
	_player.selected_slot = 0
	_player.stats_changed.emit(_player)
	assert_false(_cube().visible, "切回空格 → Cube 立即隐藏")
	assert_true(_arm().visible, "切回空格 → Arm 立即显示")
	_player.selected_slot = 1
	_player.stats_changed.emit(_player)
	assert_true(_cube().visible, "切回 planks → Cube 立即显示")


# ② attack → T = rule（vanilla 6）；逐 tick −1；6 tick 回 0 且 Hand 回初始；暂停冻结；player_place 新挥手
func test_swing() -> void:
	var t0 := int(_Rule.value(&"hand_swing_ticks"))
	assert_eq(t0, 6, "vanilla hand_swing_ticks = 6")
	# 票 W4-05 ⑧：先对齐 tick 边界再按 attack（否则 2 个 process 帧内可能跨 tick → _t 差 1 的相位偶发红）
	var tb := Mc.clock.tick_count
	while Mc.clock.tick_count == tb:
		await get_tree().physics_frame
	# attack 按下（经 parse_input_event 驱动 McInput._input 沿检测，test_mc_input ④ 口径）
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	Input.parse_input_event(ev)
	var ev2 := InputEventMouseButton.new()
	ev2.button_index = MOUSE_BUTTON_LEFT
	ev2.pressed = false
	Input.parse_input_event(ev2)
	# 只等 process 帧（边界后 2 帧内不跨物理帧 → 不落 tick）→ 一帧内 _t == T
	for i in 2:
		await get_tree().process_frame
	assert_eq(_held._t, t0, "attack 一帧 → _t == T")
	var base_rot: Vector3 = _held._base_rot
	# 逐 tick −1（票 R1-04 ⑪：按实际经过的刻数断言——headless 迭代卡顿一次跑多步物理帧时，尾部 +1 物理帧 / process 帧窗内可跨 >1 刻，
	# 固定写 t0 − 1 是并行负载下的偶发红，非顺序依赖）
	var t_tick := Mc.clock.tick_count
	await _ticks(1)
	assert_eq(_held._t, t0 - (Mc.clock.tick_count - t_tick), "每 tick −1")
	# 6 tick 后回 0 且 Hand.rotation 回初始
	for i in range(t0):
		await _ticks(1)
	assert_eq(_held._t, 0, "T tick 后回 0")
	assert_almost_eq(_held._hand.rotation.x, base_rot.x, 0.001, "Hand.rotation 回初始")
	# 暂停期间不再推进
	_held.swing()
	await _ticks(1)
	var frozen := int(_held._t)
	assert_gt(frozen, 0, "挥手进行中（前置）")
	Mc.game.pause()
	for i in 12:
		await get_tree().physics_frame  # 暂停期 tick 已停 → 等原始帧而非刻
	assert_eq(_held._t, frozen, "暂停期间 _t 不推进")
	Mc.game.resume()
	# block_edited(player_place) → 新挥手；其他 cause 不触发
	await _ticks(t0 + 1)
	assert_eq(_held._t, 0, "挥手已结束（前置）")
	Mc.events.emit(&"block_edited", [Vector3i.ZERO, null, null, &"player_break"])
	assert_eq(_held._t, 0, "player_break 不触发")
	Mc.events.emit(&"block_edited", [Vector3i.ZERO, null, null, &"player_place"])
	assert_eq(_held._t, t0, "player_place → 新挥手")
	await _ticks(t0 + 1)  # 收尾归零，给下一用例干净相位


# ③ R3-01 attack swing loop：按住 attack 挥完同 tick 续挥（_t 不过 0）；松手后不再续
func test_swing_loop_while_held() -> void:
	var t0 := int(_Rule.value(&"hand_swing_ticks"))
	var tb := Mc.clock.tick_count
	while Mc.clock.tick_count == tb:
		await get_tree().physics_frame
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	Input.parse_input_event(ev)  # 只按不放（按住连挖）
	for i in 2:
		await get_tree().process_frame
	assert_eq(_held._t, t0, "按下沿 → 首挥 T")
	var ta := Mc.clock.tick_count
	await _ticks(t0)
	assert_gt(_held._t, 0, "按住 → 挥完立即续挥（修复前此处 _t == 0）")
	var ta2 := Mc.clock.tick_count
	await _ticks(t0)
	var d2 := Mc.clock.tick_count - ta2
	var expected := t0 if d2 % t0 == 0 else t0 - (d2 % t0)  # 循环相位按实过刻数推（R1-04 ⑪ 口径）
	assert_eq(_held._t, expected, "续挥按 T 循环（实过 %d 刻）" % d2)
	Input.action_release(&"mc_attack")
	await _ticks(t0 + 1)
	assert_eq(_held._t, 0, "松手 → 挥完即停")
	await _ticks(3)
	assert_eq(_held._t, 0, "松手后不再续挥")
