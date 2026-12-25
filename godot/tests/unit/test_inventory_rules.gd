extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

var _stats: Array = []

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_fixture_column()
	_fixture_floor()
	_stats = []
	await get_tree().process_frame

func after_each() -> void:
	for a in [&"drop", &"sprint", &"attack", &"forward", &"hotbar_1", &"hotbar_2", &"hotbar_5", &"hotbar_9"]:
		Input.action_release(&"mc_" + a)
	Mc.input._set_blocked(false)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._end()
	Mc.world._columns.clear()
	Mc.save._loaded_player = null
	Mc.packs.unload(&"vanilla")
	_slot_wipe()

func _slot_wipe() -> void:
	var dir := "user://mc/slot1"
	if DirAccess.dir_exists_absolute(dir):
		for f: String in DirAccess.get_files_at(dir):
			DirAccess.remove_absolute(dir + "/" + f)
		DirAccess.remove_absolute(dir)

func _fixture_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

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

func test_hotbar_key_and_wheel() -> void:
	var p := _player()
	Input.action_press(&"mc_hotbar_5")
	await _ticks(1)
	Input.action_release(&"mc_hotbar_5")
	assert_eq(p.selected_slot, 4, "hotbar_5 → selected_slot == 4")
	Mc.input._input(_wheel_ev(true))
	Mc.input._input(_wheel_ev(true))
	await _ticks(1)
	assert_eq(p.selected_slot, 6, "滚轮下 ×2：4 → 6")
	p.selected_slot = 8
	Mc.input._input(_wheel_ev(true))
	await _ticks(1)
	assert_eq(p.selected_slot, 0, "槽 8 下滚 → 0")
	p.selected_slot = 0
	Mc.input._input(_wheel_ev(false))
	await _ticks(1)
	assert_eq(p.selected_slot, 8, "槽 0 上滚 → 8")

func _scroll(button: MouseButton) -> void:
	var ev := _wheel_ev(true)
	ev.button_index = button
	Input.parse_input_event(ev)
	var up: InputEventMouseButton = ev.duplicate()
	up.pressed = false
	Input.parse_input_event(up)
	Input.flush_buffered_events()

func test_wheel_ignored_while_screen_open() -> void:
	var p := _player()
	p.selected_slot = 4
	var screen := Control.new()
	Mc.hud.open(screen)
	for i in 2:
		_scroll(MOUSE_BUTTON_WHEEL_DOWN)
	await _ticks(1)
	Mc.hud.close(screen)
	await _ticks(1)
	assert_eq(p.selected_slot, 4, "开屏期间滚轮下 ×2 不改选中槽（关屏后仍为 4）")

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

func test_drop_empty_hand() -> void:
	var p := _player()
	p.inventory.set_slot(0, McStack.new())
	var n := Mc.entities.all().size()
	Input.action_press(&"mc_drop")
	await _ticks(1)
	Input.action_release(&"mc_drop")
	assert_eq(Mc.entities.all().size(), n, "空手丢弃 → 无实体")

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
	var prev_player: McPlayer = Mc.game.player
	Mc.game.player = p
	var ok: bool = await Mc.save.save(1)
	Mc.game.player = prev_player
	assert_true(ok, "await Mc.save.save(1) → true")
	Mc.world._end()
	Mc.world._columns.clear()
	assert_true(Mc.save.load(1), "Mc.save.load(1) → true")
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
