## test_inventory_rules.gd — test
## 职责：W3-02 36 格规则用例 —— 快捷栏 1–9 / 滚轮（8→0 / 0→8 环绕）、Q 丢 1 / Ctrl+Q 丢整组 / 空手不丢、
##   实体 thrown + 拾取延迟 40、stats_changed 节拍、输入阻断、库存存档 round-trip、rule 新键（vanilla / 零包）
## interface: test_*（GUT）
## 依赖: Mc 门面、McPlayer / McInput / Rule、packs/vanilla（mc:item + rule 表）、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；tick 推进 = 3 物理帧 + 1 process_frame
## 禁止事项: 引擎数值断言只读 rule（T3 口径）；存档槽用 user://mc/slot1，after_each 清场
extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

# 回执（lambda 按值捕获局部变量 → 成员变量接，计划 §4.6）
var _stats: Array = []


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_fixture_column()
	_fixture_floor()
	_stats = []


func after_each() -> void:
	for a in [&"drop", &"sprint", &"attack", &"forward", &"hotbar_1", &"hotbar_2", &"hotbar_5", &"hotbar_9"]:
		Input.action_release(&"mc_" + a)
	Mc.input._set_blocked(false)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._end()
	Mc.world._columns.clear()
	# 票 R1-04 ⑮：test_save_inventory_roundtrip 直接 Mc.save.load(1) → _loaded_player 暂存，只等下一次 world_started
	# 写回新玩家（传送回夹具坐标 (2, 0.5, 0.5) + 背包覆盖）⇒ 紧随的 test_play_scene 玩家埋进石头摔死 → 清暂存
	Mc.save._loaded_player = null
	Mc.packs.unload(&"vanilla")
	_slot_wipe()


# 删存档槽（验收 ④ 场地）
func _slot_wipe() -> void:
	var dir := "user://mc/slot1"
	if DirAccess.dir_exists_absolute(dir):
		for f: String in DirAccess.get_files_at(dir):
			DirAccess.remove_absolute(dir + "/" + f)
		DirAccess.remove_absolute(dir)


# 已 GENERATED 夹具列（0,0）——实体 spawn 的 is_loaded 判据
func _fixture_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


# 平地：64×64 StaticBody 顶面 y = 0（照 test_player_physics 夹具）
func _fixture_floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)


func _player(pos := Vector3(2, 0.5, 0.5)) -> McPlayer:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.global_position = pos
	return p


func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame


func _wheel_ev(down: bool) -> InputEventMouseButton:
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_WHEEL_DOWN if down else MOUSE_BUTTON_WHEEL_UP
	ev.pressed = true
	return ev


# ---- 验收 ①：hotbar_5 直选 / 滚轮累计与环绕 ----

func test_hotbar_key_and_wheel() -> void:
	var p := _player()
	Input.action_press(&"mc_hotbar_5")
	await _ticks(1)
	Input.action_release(&"mc_hotbar_5")
	assert_eq(p.selected_slot, 4, "hotbar_5 → selected_slot == 4")
	# 下滚两次：4 → 6（下 = 后一格）
	Mc.input._input(_wheel_ev(true))
	Mc.input._input(_wheel_ev(true))
	await _ticks(1)
	assert_eq(p.selected_slot, 6, "滚轮下 ×2：4 → 6")
	# 槽 8 下滚 → 0；槽 0 上滚 → 8（wrapi 环绕）
	p.selected_slot = 8
	Mc.input._input(_wheel_ev(true))
	await _ticks(1)
	assert_eq(p.selected_slot, 0, "槽 8 下滚 → 0")
	p.selected_slot = 0
	Mc.input._input(_wheel_ev(false))
	await _ticks(1)
	assert_eq(p.selected_slot, 8, "槽 0 上滚 → 8")


# ---- 验收 ②：Q 丢 1 个 / Ctrl+Q（sprint 同按）丢整组 ----

func test_drop_one() -> void:
	var p := _player()
	var s := McStack.new()
	s.item_id = &"minecraft:oak_planks"
	s.count = 10
	p.inventory.set_slot(0, s)
	Input.action_press(&"mc_drop")
	await _ticks(1)
	Input.action_release(&"mc_drop")
	assert_eq(p.inventory.get_slot(0).count, 9, "槽剩 9 个")
	assert_eq(Mc.entities.all().size(), 1, "场景多 1 个 mc:item")
	if Mc.entities.all().size() == 1:
		var e: McEntity = Mc.entities.all()[0]
		var st: Dictionary = e.data["stack"]
		assert_eq(int(st["count"]), 1, "实体 count == 1")
		assert_true(bool(e.data.get("thrown", false)), "thrown == true")
		assert_between(e._pickup_delay, 39, 40,
			"_pickup_delay == rule(pickup_delay_thrown_ticks) == 40（同 tick 末已 −1，边界差 1）")


func test_drop_all_with_sprint() -> void:
	var p := _player()
	var s := McStack.new()
	s.item_id = &"minecraft:oak_planks"
	s.count = 10
	p.inventory.set_slot(0, s)
	Input.action_press(&"mc_sprint")
	Input.action_press(&"mc_drop")
	await _ticks(1)
	Input.action_release(&"mc_drop")
	Input.action_release(&"mc_sprint")
	assert_true(p.inventory.get_slot(0).is_empty(), "整组丢出 → 槽空")
	var total := 0
	for e in Mc.entities.all():
		total += int(e.data["stack"]["count"])
	assert_eq(total, 10, "实体承载 9 + 1 = 10 个")


# ---- 验收 ③：空手 Q → 无实体、无报错 ----

func test_drop_empty_hand() -> void:
	var p := _player()
	p.inventory.set_slot(0, McStack.new())
	var n := Mc.entities.all().size()
	Input.action_press(&"mc_drop")
	await _ticks(1)
	Input.action_release(&"mc_drop")
	assert_eq(Mc.entities.all().size(), n, "空手丢弃 → 无实体")


# ---- 验收 ④：库存存档 round-trip（36 格含 data）----

func test_save_inventory_roundtrip() -> void:
	_fixture_column()
	var p := McPlayer.new()
	add_child_autofree(p)
	var s0 := McStack.new()
	s0.item_id = &"minecraft:oak_planks"
	s0.count = 64
	var s1 := McStack.new()
	s1.item_id = &"minecraft:stick"
	s1.count = 5
	var s2 := McStack.new()
	s2.item_id = &"minecraft:wooden_pickaxe"
	s2.count = 1
	s2.data = {"damage": 3}
	p.inventory.set_slot(0, s0)
	p.inventory.set_slot(1, s1)
	p.inventory.set_slot(2, s2)
	p.selected_slot = 3
	Mc.world._begin(7)
	# save 写的是 Mc.game.player → 临时挂载本测试玩家（McPlayer.player 为普通 var，W1-06 口径）
	var prev_player: McPlayer = Mc.game.player
	Mc.game.player = p
	var ok: bool = await Mc.save.save(1)
	Mc.game.player = prev_player
	assert_true(ok, "await Mc.save.save(1) → true")
	Mc.world._end()
	Mc.world._columns.clear()
	assert_true(Mc.save.load(1), "Mc.save.load(1) → true")
	# 起世界侧：新玩家从 meta.player 恢复（生产侧恢复调用在 W3-03+；此处白盒 _load_dict，票契约 4 路径）
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("user://mc/slot1/meta.json"))
	var p2 := McPlayer.new()
	add_child_autofree(p2)
	p2._load_dict(meta["player"])
	assert_eq(p2.selected_slot, 3, "selected_slot round-trip")
	for i in range(36):
		var a := p.inventory.get_slot(i)
		var b := p2.inventory.get_slot(i)
		assert_eq(b.item_id, a.item_id, "槽 %d id 相等" % i)
		assert_eq(b.count, a.count, "槽 %d count 相等" % i)
		assert_eq(float(b.data.get("damage", 0)), float(a.data.get("damage", 0)), "槽 %d data 相等" % i)
	assert_eq(p2.inventory.get_slot(2).data.get("damage", 0), 3.0, "wooden_pickaxe damage == 3")
	_slot_wipe()


# ---- 验收 ⑤：stats_changed —— 切槽 ≥ 1 次；静止 10 tick 不发 ----

func test_stats_changed_beats() -> void:
	var p := _player()
	p.stats_changed.connect(func(pl) -> void: _stats.append(pl))
	Input.action_press(&"mc_hotbar_2")
	await _ticks(1)
	Input.action_release(&"mc_hotbar_2")
	assert_gt(_stats.size(), 0, "切槽 → stats_changed ≥ 1 次")
	var before: int = _stats.size()
	await _ticks(10)
	assert_eq(_stats.size(), before, "静止 10 tick 不发")


# ---- 验收 3（票面）：阻断 ----

func test_input_blocked() -> void:
	Input.action_press(&"mc_attack")
	Input.action_press(&"mc_forward")
	assert_true(Mc.input.is_pressed(&"attack"), "未阻断 → attack 真")
	Mc.input._set_blocked(true)
	assert_false(Mc.input.is_pressed(&"attack"), "阻断 → is_pressed 假")
	assert_false(Mc.input.just_pressed(&"attack"), "阻断 → just_pressed 假")
	assert_eq(Mc.input.move_vector(), Vector2.ZERO, "阻断 → move_vector 零")
	Mc.input._inject_look(Vector2(3, 3))
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "阻断 → look_delta 零")
	Mc.input._set_blocked(false)
	assert_true(Mc.input.is_pressed(&"attack"), "解除 → 恢复")
	assert_ne(Mc.input.move_vector(), Vector2.ZERO, "解除 → move_vector 恢复")
	Input.action_release(&"mc_attack")
	Input.action_release(&"mc_forward")


# ---- 验收 4：rule 新键（vanilla 原版值 / 零包缺省非原版值）+ 空绑定动作存在 ----

func test_rule_values_and_empty_bindings() -> void:
	assert_eq(int(Rule.value(&"item_name_hold_ticks")), 40, "vanilla item_name_hold_ticks 40")
	assert_eq(int(Rule.value(&"item_name_fade_ticks")), 10, "vanilla item_name_fade_ticks 10")
	assert_eq(int(Rule.value(&"hand_swing_ticks")), 6, "vanilla hand_swing_ticks 6")
	assert_eq(int(Rule.value(&"air_max_ticks")), 300, "vanilla air_max_ticks 300")
	assert_true(InputMap.has_action(&"inventory_more"), "空绑定 inventory_more 存在")
	assert_true(InputMap.has_action(&"inventory_less"), "空绑定 inventory_less 存在")
	Mc.packs.unload(&"vanilla")
	assert_eq(int(Rule.value(&"item_name_hold_ticks")), 10, "零包 item_name_hold_ticks 10（非原版）")
	assert_eq(int(Rule.value(&"item_name_fade_ticks")), 2, "零包 item_name_fade_ticks 2")
	assert_eq(int(Rule.value(&"hand_swing_ticks")), 4, "零包 hand_swing_ticks 4")
	assert_eq(int(Rule.value(&"air_max_ticks")), 20, "零包 air_max_ticks 20")
