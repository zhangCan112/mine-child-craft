extends GutTest

const _Runtime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Redstone := preload("res://mc_engine/internal/redstone_engine.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const SEED: int = 17
const STONE := &"minecraft:stone"
const LEVER := &"minecraft:lever"
const LAMP := &"minecraft:redstone_lamp"
const SAND := &"minecraft:sand"
const STICKY := &"minecraft:sticky_piston"
const MOVED: StringName = &"moved"
const DOOR := &"minecraft:oak_door"
const TRAPDOOR := &"minecraft:oak_trapdoor"
const GATE := &"minecraft:oak_fence_gate"
const TNT := &"minecraft:tnt"
const WIRE := &"minecraft:redstone_wire"
const SOURCE := &"minecraft:redstone_block"
const REPEATER := &"minecraft:repeater"
const OPEN: StringName = &"open"
const FACES: Array[String] = ["north", "south", "west", "east"]
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const SLOT: int = 24
const TICK_KEY: String = "mc:tick"
const TORCH := &"minecraft:redstone_torch"
const BUTTON := &"minecraft:stone_button"
const OBSERVER := &"minecraft:observer"
const PLATE := &"minecraft:stone_pressure_plate"
const HOPPER := &"minecraft:hopper"
const CHEST := &"minecraft:chest"
const RAIL := &"minecraft:rail"
const DIRT := &"minecraft:dirt"
const FAR: int = 80
const FAR_CHUNK := Vector2i(5, 0)

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _begin() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(STONE))
	Mc.clock._tick()

func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"), "预置 %s @ %s" % [id, str(pos)])

func _floor_body(min_p: Vector3, size: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = McEntities.LAYER_BLOCK
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	body.add_child(shape)
	body.position = min_p + size * 0.5
	add_child(body)

func _settle() -> void:
	Mc.world._notify_ready(Vector2i.ZERO)
	Mc.clock._tick()
	Mc.clock._tick()

func _ticks(n: int) -> void:
	for i in range(n):
		Mc.clock._tick()

func _use(pos: Vector3i) -> bool:
	var cb := Mc.hooks.get_hook(&"use_block")
	return bool(cb.call(pos, Mc.world.get_block(pos), null, McStack.new()))

func _prop(pos: Vector3i, key: StringName) -> Variant:
	return Mc.world.get_block(pos).get_prop(key)

func _flag(pos: Vector3i, key: StringName) -> bool:
	var v: Variant = _prop(pos, key)
	return v is bool and bool(v)

func _num(pos: Vector3i, key: StringName) -> int:
	var v: Variant = _prop(pos, key)
	return int(v) if (v is int or v is float) else -1

func _count(id: StringName) -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.id == id:
			n += 1
	return n

func _find(id: StringName) -> McEntity:
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.id == id:
			return ent
	return null

func _rt():
	return Mc.world._redstone

func test_runtime_wired_into_world_tick_loop() -> void:
	_begin()
	assert_not_null(_rt(), "McWorld 持有红石刻循环实例")
	assert_eq(_rt().get_script(), _Runtime, "实例脚本 = redstone_runtime")
	_place(Vector3i(4, 64, 4), LEVER)
	_place(Vector3i(5, 64, 4), LAMP)
	_settle()
	assert_eq(_rt().active_count(), 0, "拉杆与灯不是常驻件")
	_use(Vector3i(4, 64, 4))
	_ticks(1)
	assert_gt(_rt().dirty_count(), 0, "编辑结算后邻居入脏集")
	_ticks(2)
	assert_eq(_flag(Vector3i(5, 64, 4), &"lit"), true, "拉杆直接点亮相邻红石灯")
	Mc.world._end()
	assert_eq(_rt().dirty_count(), 0, "world 结束清空脏集")

func test_lever_lights_lamp_directly_and_through_conducting_block() -> void:
	_begin()
	_place(Vector3i(4, 64, 4), STONE)
	_place(Vector3i(4, 65, 4), LEVER)
	_place(Vector3i(3, 65, 4), LAMP)
	_place(Vector3i(5, 64, 4), LAMP)
	_settle()
	var direct := Vector3i(3, 65, 4)
	var via_block := Vector3i(5, 64, 4)
	assert_false(_flag(direct, &"lit"), "开局灯灭")
	assert_false(_flag(via_block, &"lit"), "开局灯灭（隔石块）")
	assert_true(_use(Vector3i(4, 65, 4)), "右键拉杆")
	_ticks(3)
	assert_true(_flag(direct, &"lit"), "拉杆点亮相邻红石灯")
	assert_true(_flag(via_block, &"lit"), "拉杆强充能石块 → 隔石块的灯也点亮")
	assert_true(bool(Mc.world.get_block_data(via_block).get("lit", false)), "灯 lit 写回 block_data")
	assert_true(_use(Vector3i(4, 65, 4)), "再右键拉杆")
	_ticks(3)
	assert_false(_flag(direct, &"lit"), "拉杆关闭 → 灯灭")
	assert_false(_flag(via_block, &"lit"), "拉杆关闭 → 隔石块的灯灭")

func test_torch_inverter_switches_after_delay() -> void:
	_begin()
	_place(Vector3i(8, 64, 4), STONE)
	_place(Vector3i(8, 65, 4), LEVER)
	_place(Vector3i(8, 64, 5), STONE)
	_place(Vector3i(8, 65, 5), &"minecraft:redstone_torch")
	_place(Vector3i(9, 65, 5), LAMP)
	var torch := Vector3i(8, 65, 5)
	var lamp := Vector3i(9, 65, 5)
	_settle()
	_ticks(2)
	assert_true(_flag(torch, &"lit"), "开局火把点亮")
	assert_true(_flag(lamp, &"lit"), "火把点亮相邻灯")
	_use(Vector3i(8, 65, 4))
	_ticks(2)
	assert_true(_flag(torch, &"lit"), "同刻火把未熄（延迟未到）")
	_ticks(2)
	assert_false(_flag(torch, &"lit"), "延迟后火把熄灭")
	assert_false(bool(Mc.world.get_block_data(torch).get("lit", true)), "火把 lit 写回 block_data")
	_ticks(2)
	assert_false(_flag(lamp, &"lit"), "火把熄灭 → 灯灭")
	_use(Vector3i(8, 65, 4))
	_ticks(6)
	assert_true(_flag(torch, &"lit"), "拉杆关闭 → 火把复燃")
	assert_true(_flag(lamp, &"lit"), "灯复亮")

func test_repeater_delays_and_side_lock_holds_output() -> void:
	_begin()
	for x in range(11, 14):
		_place(Vector3i(x, 64, 4), STONE)
	_place(Vector3i(11, 65, 4), LEVER)
	_place(Vector3i(12, 65, 4), &"minecraft:repeater", {&"facing": "east", &"delay": 1})
	_place(Vector3i(13, 65, 4), LAMP)
	var rep := Vector3i(12, 65, 4)
	var lamp := Vector3i(13, 65, 4)
	_settle()
	_ticks(2)
	assert_false(_flag(rep, &"powered"), "开局中继器未充能")
	_use(Vector3i(11, 65, 4))
	_ticks(3)
	assert_false(_flag(rep, &"powered"), "延迟内中继器未翻转")
	_ticks(3)
	assert_true(_flag(rep, &"powered"), "延迟后中继器充能")
	assert_true(_flag(lamp, &"lit"), "中继器点亮前方灯")
	_place(Vector3i(12, 64, 5), STONE)
	_place(Vector3i(12, 65, 5), &"minecraft:repeater", {&"facing": "north", &"delay": 1})
	_place(Vector3i(12, 65, 6), &"minecraft:redstone_block")
	_settle()
	_ticks(6)
	assert_true(_flag(rep, &"locked"), "侧向充能中继器 → 锁存")
	_use(Vector3i(11, 65, 4))
	_ticks(6)
	assert_true(_flag(rep, &"powered"), "锁存时输入归零仍保持输出")
	assert_true(Mc.world.edit(Vector3i(12, 65, 6), McBlockState.new(), &"pack"), "拆红石块")
	_ticks(8)
	assert_false(_flag(rep, &"locked"), "解锁")
	assert_false(_flag(rep, &"powered"), "解锁后随输入归零")
	assert_false(_flag(lamp, &"lit"), "灯灭")

func test_wire_network_spreads_power_and_lights_lamp() -> void:
	_begin()
	_place(Vector3i(3, 65, 13), &"minecraft:redstone_block")
	for x in range(3, 10):
		_place(Vector3i(x, 64, 13), STONE)
	for x in range(4, 9):
		_place(Vector3i(x, 65, 13), &"minecraft:redstone_wire")
	_place(Vector3i(9, 65, 13), LAMP)
	_settle()
	_ticks(3)
	var powers: Array = []
	for x in range(4, 9):
		powers.append(_num(Vector3i(x, 65, 13), &"power"))
	assert_eq(powers, [15, 14, 13, 12, 11] as Array, "红石粉逐格衰减 15 → 11")
	assert_true(_flag(Vector3i(9, 65, 13), &"lit"), "线尾红石灯点亮")
	assert_eq(int(Mc.world.get_block_data(Vector3i(8, 65, 13)).get("power", -1)), 11,
		"红石粉 power 写回 block_data")
	assert_true(Mc.world.edit(Vector3i(3, 65, 13), McBlockState.new(), &"player_break"), "拆红石块")
	_ticks(4)
	for x in range(4, 9):
		assert_eq(_num(Vector3i(x, 65, 13), &"power"), 0, "电源拆除后 %d 格归零" % x)
	assert_false(_flag(Vector3i(9, 65, 13), &"lit"), "灯灭")

func test_button_lights_then_auto_releases() -> void:
	_begin()
	_place(Vector3i(5, 65, 8), STONE)
	_place(Vector3i(5, 65, 7), LAMP)
	_place(Vector3i(4, 65, 8), &"minecraft:stone_button", {&"facing": "west"})
	var btn := Vector3i(4, 65, 8)
	var lamp := Vector3i(5, 65, 7)
	_settle()
	assert_false(_flag(btn, &"powered"), "开局按钮未按下")
	assert_true(_use(btn), "右键按钮")
	assert_true(_flag(btn, &"powered"), "按钮按下")
	_ticks(3)
	assert_true(_flag(lamp, &"lit"), "按钮经石块点亮灯")
	_ticks(16)
	assert_true(_flag(btn, &"powered"), "按钮持续期（第 19 刻）仍按下")
	_ticks(2)
	assert_true(_flag(btn, &"powered"), "第 21 刻仍按下")
	_ticks(1)
	assert_false(_flag(btn, &"powered"), "redstone_button_ticks 后自动弹起")
	_ticks(3)
	assert_false(_flag(lamp, &"lit"), "弹起后灯灭")

func test_pressure_plate_follows_player_presence() -> void:
	_begin()
	_floor_body(Vector3(0, 63, 0), Vector3(16, 1, 16))
	_place(Vector3i(8, 64, 8), &"minecraft:stone_pressure_plate")
	var plate := Vector3i(8, 64, 8)
	_settle()
	assert_eq(_rt().active_count(), 1, "压力板登记为常驻件")
	var p := FX.make_player(self, Vector3(8.5, 64.2, 8.5))
	await FX.push_ticks(self, 2)
	assert_true(_flag(plate, &"powered"), "玩家踩上 → 压力板按下")
	p.global_position = Vector3(2.5, 64.2, 2.5)
	await FX.push_ticks(self, 3)
	assert_false(_flag(plate, &"powered"), "玩家离开 → 压力板弹起")

func test_observer_emits_pulse_when_watched_cell_changes() -> void:
	_begin()
	_place(Vector3i(13, 64, 8), STONE)
	_place(Vector3i(12, 65, 8), &"minecraft:observer", {&"facing": "east"})
	_place(Vector3i(13, 65, 8), LAMP)
	var obs := Vector3i(12, 65, 8)
	var lamp := Vector3i(13, 65, 8)
	var watched := Vector3i(11, 65, 8)
	_settle()
	_ticks(2)
	assert_false(_flag(obs, &"powered"), "开局侦测器静默")
	assert_true(Mc.world.edit(watched, Mc.blocks.state(STONE), &"pack"), "被观测格放置方块")
	var pulses: Array = []
	for i in range(9):
		Mc.clock._tick()
		pulses.append([_flag(obs, &"powered"), _flag(lamp, &"lit")])
	assert_true(pulses.has([true, true]), "侦测到变化：输出脉冲点亮前方灯 %s" % str(pulses))
	assert_false(pulses[8][0], "脉冲结束后归零")
	assert_false(pulses[8][1], "灯随脉冲熄灭")
	assert_eq(int(Mc.world.get_block_data(obs).get("pulse_ticks", 0)), 1, "trigger_observer 脉冲标记落盘")

func test_piston_extends_with_head_pushes_and_sticky_pulls_back() -> void:
	_begin()
	for x in range(4, 9):
		_place(Vector3i(x, 64, 12), STONE)
	_place(Vector3i(4, 65, 12), &"minecraft:piston", {&"facing": "east"})
	_place(Vector3i(4, 66, 12), LEVER)
	_place(Vector3i(5, 65, 12), STONE)
	var piston := Vector3i(4, 65, 12)
	var lever := Vector3i(4, 66, 12)
	var head := Vector3i(5, 65, 12)
	_settle()
	assert_false(_flag(piston, &"extended"), "开局活塞收回")
	_use(lever)
	_ticks(3)
	assert_true(_flag(piston, &"extended"), "通电后活塞伸出")
	assert_eq(Mc.world.get_block(head).def_id, &"minecraft:piston_head", "伸出格生成活塞头方块")
	assert_eq(str(_prop(head, &"facing")), "east", "活塞头朝向随活塞")
	assert_eq(str(_prop(head, &"type")), "normal", "普通活塞头类型")
	assert_eq(Mc.world.get_block(Vector3i(6, 65, 12)).def_id, STONE, "紧贴活塞头的石块被推 1 格")
	_use(lever)
	_ticks(3)
	assert_false(_flag(piston, &"extended"), "断电活塞收回")
	assert_true(Mc.world.get_block(head).is_air(), "收回后活塞头消失")
	assert_eq(Mc.world.get_block(Vector3i(6, 65, 12)).def_id, STONE, "普通活塞不回拉")
	_place(Vector3i(4, 65, 14), &"minecraft:sticky_piston", {&"facing": "east"})
	_place(Vector3i(4, 66, 14), LEVER)
	_place(Vector3i(5, 65, 14), STONE)
	_settle()
	var sticky := Vector3i(4, 65, 14)
	_use(Vector3i(4, 66, 14))
	_ticks(3)
	assert_true(_flag(sticky, &"extended"), "粘性活塞伸出")
	assert_eq(str(_prop(Vector3i(5, 65, 14), &"type")), "sticky", "粘性活塞头类型")
	assert_eq(Mc.world.get_block(Vector3i(6, 65, 14)).def_id, STONE, "石块被推到 6")
	_use(Vector3i(4, 66, 14))
	_ticks(3)
	assert_false(_flag(sticky, &"extended"), "粘性活塞收回")
	assert_eq(Mc.world.get_block(Vector3i(5, 65, 14)).def_id, STONE, "粘性活塞回拉石块")

func _ticks_until_extended(piston: Vector3i, max_ticks: int) -> bool:
	for i in range(max_ticks):
		_ticks(1)
		if _flag(piston, &"extended"):
			return true
	return false

func test_sticky_piston_one_tick_pulse_leaves_block_in_front() -> void:
	_begin()
	for z in [10, 12]:
		for x in range(4, 10):
			_place(Vector3i(x, 64, z), STONE)
		_place(Vector3i(4, 65, z), STICKY, {&"facing": "east"})
		_place(Vector3i(4, 66, z), LEVER)
		_place(Vector3i(5, 65, z), STONE)
	var piston := Vector3i(4, 65, 10)
	var lever := Vector3i(4, 66, 10)
	var head := Vector3i(5, 65, 10)
	var front := Vector3i(6, 65, 10)
	var piston_b := Vector3i(4, 65, 12)
	var lever_b := Vector3i(4, 66, 12)
	var head_b := Vector3i(5, 65, 12)
	var front_b := Vector3i(6, 65, 12)
	_settle()
	_use(lever)
	assert_true(_ticks_until_extended(piston, 4), "前置：粘性活塞已伸出")
	assert_eq(Mc.world.get_block(head).def_id, &"minecraft:piston_head", "前置：活塞头紧贴石块")
	assert_eq(Mc.world.get_block(front).def_id, STONE, "前置：石块被推到活塞头前一格")
	_use(lever)
	_ticks(3)
	assert_false(_flag(piston, &"extended"), "短脉冲后活塞收回")
	assert_true(Mc.world.get_block(head).is_air(), "短脉冲后活塞头消失")
	assert_eq(Mc.world.get_block(front).def_id, STONE, "短脉冲：石块留在前方，不回拉")
	_use(lever)
	assert_true(_ticks_until_extended(piston, 4), "再次通电：活塞伸出")
	assert_eq(Mc.world.get_block(head).def_id, &"minecraft:piston_head", "再次通电：活塞头伸进空出的那一格")
	assert_eq(Mc.world.get_block(front).def_id, STONE, "再次通电：隔着一格空隙的石块不被推")
	_use(lever_b)
	assert_true(_ticks_until_extended(piston_b, 4), "对照：同布景的粘性活塞伸出")
	assert_eq(Mc.world.get_block(front_b).def_id, STONE, "对照：石块被推到活塞头前一格")
	_ticks(3)
	_use(lever_b)
	_ticks(3)
	assert_false(_flag(piston_b, &"extended"), "对照：多带电几刻后活塞收回")
	assert_eq(Mc.world.get_block(head_b).def_id, STONE, "对照：多带电几刻的粘性活塞把石块拉回活塞头格")
	assert_true(Mc.world.get_block(front_b).is_air(), "对照：前方一格腾空")

func test_pushed_sand_over_edge_falls() -> void:
	_begin()
	for x in range(4, 7):
		_place(Vector3i(x, 64, 8), STONE)
	_place(Vector3i(4, 65, 8), &"minecraft:piston", {&"facing": "east"})
	_place(Vector3i(4, 66, 8), LEVER)
	_place(Vector3i(5, 65, 8), STONE)
	_place(Vector3i(6, 65, 8), SAND)
	var lever := Vector3i(4, 66, 8)
	var head := Vector3i(5, 65, 8)
	var stone_dst := Vector3i(6, 65, 8)
	var dst := Vector3i(7, 65, 8)
	_settle()
	assert_eq(Mc.world.get_block(stone_dst).def_id, SAND, "前置：沙在石头之后")
	assert_true(Mc.world.get_block(dst + Vector3i(0, -1, 0)).is_air(), "前置：目标格下方悬空")
	assert_eq(_count(&"minecraft:falling_block"), 0, "前置：没有下落实体")
	_use(lever)
	_ticks(4)
	assert_eq(Mc.world.get_block(head).def_id, &"minecraft:piston_head", "活塞头伸出")
	assert_eq(Mc.world.get_block(stone_dst).def_id, STONE, "石头被推 1 格")
	assert_true(Mc.world.get_block(dst).is_air(), "被推到悬空处的沙下落")
	assert_gt(_count(&"minecraft:falling_block"), 0, "生成下落实体")

func test_sticky_pull_keeps_block_data_on_real_tick_path() -> void:
	_begin()
	for x in range(4, 8):
		_place(Vector3i(x, 64, 14), STONE)
	_place(Vector3i(4, 65, 14), STICKY, {&"facing": "east"})
	_place(Vector3i(4, 66, 14), LEVER)
	_place(Vector3i(5, 65, 14), STONE)
	var piston := Vector3i(4, 65, 14)
	var lever := Vector3i(4, 66, 14)
	var head := Vector3i(5, 65, 14)
	var front := Vector3i(6, 65, 14)
	var seen: Dictionary = {}
	var sub: int = Mc.events.on(&"block_edited", func(pos: Vector3i, _old, _new, cause: StringName) -> void:
		seen["%s|%s" % [pos, cause]] = true)
	_settle()
	Mc.world.set_block_data(head, {"k": 3})
	_use(lever)
	_ticks(3)
	assert_true(_flag(piston, &"extended"), "前置：粘性活塞伸出")
	assert_eq(Mc.world.get_block(front).def_id, STONE, "石块被推到活塞头前一格")
	assert_eq(Mc.world.get_block_data(front), {"k": 3}, "石块的数据随推进迁移")
	assert_true(seen.has("%s|%s" % [front, MOVED]), "推进以 moved 原因发 block_edited")
	_use(lever)
	_ticks(3)
	assert_false(_flag(piston, &"extended"), "粘性活塞收回")
	assert_eq(Mc.world.get_block(head).def_id, STONE, "石块被拉回活塞头格")
	assert_eq(Mc.world.get_block_data(head), {"k": 3}, "回拉当刻结算后石块的数据仍在")
	assert_true(seen.has("%s|%s" % [head, MOVED]), "回拉以 moved 原因发 block_edited")
	Mc.events.off(sub)

func test_hopper_feeds_chest_on_real_ticks_and_locks_when_powered() -> void:
	_begin()
	for y in range(64, 67):
		_place(Vector3i(8, y, 12), STONE)
	_place(Vector3i(8, 66, 12), &"minecraft:chest")
	_place(Vector3i(8, 65, 12), &"minecraft:hopper", {&"facing": "down"})
	_place(Vector3i(8, 64, 12), &"minecraft:chest")
	_settle()
	assert_eq(_rt().active_count(), 1, "漏斗登记为常驻件")
	var top: McInventory = Mc.world.get_container(Vector3i(8, 66, 12))
	var low: McInventory = Mc.world.get_container(Vector3i(8, 64, 12))
	top.set_slot(0, Mc.items.stack(&"minecraft:dirt", 3))
	_ticks(40)
	assert_eq(top.count_of(&"minecraft:dirt"), 0, "上方箱子被漏斗抽空")
	assert_eq(low.count_of(&"minecraft:dirt"), 3, "下方箱子收到 3 件")
	_place(Vector3i(8, 65, 13), LEVER)
	_settle()
	top.set_slot(0, Mc.items.stack(&"minecraft:dirt", 1))
	_use(Vector3i(8, 65, 13))
	_ticks(20)
	assert_eq(top.count_of(&"minecraft:dirt"), 1, "充能漏斗锁止：不再抽取")

func test_dispenser_fires_once_per_rising_edge() -> void:
	_begin()
	_place(Vector3i(12, 64, 12), STONE)
	_place(Vector3i(12, 65, 12), &"minecraft:dispenser", {&"facing": "east"})
	_place(Vector3i(12, 66, 12), LEVER)
	var disp := Vector3i(12, 65, 12)
	_settle()
	assert_eq(_rt().active_count(), 1, "发射器登记为常驻件")
	var inv: McInventory = Mc.world.get_container(disp)
	inv.set_slot(0, Mc.items.stack(&"minecraft:arrow", 3))
	var lever := Vector3i(12, 66, 12)
	_use(lever)
	_ticks(4)
	assert_eq(_count(&"minecraft:arrow"), 1, "上升沿发射 1 支箭")
	_ticks(10)
	assert_eq(_count(&"minecraft:arrow"), 1, "持续充能不重复发射")
	_use(lever)
	_ticks(3)
	_use(lever)
	_ticks(4)
	assert_eq(_count(&"minecraft:arrow"), 2, "再次上升沿再发射 1 支")
	assert_eq(inv.count_of(&"minecraft:arrow"), 1, "箭消耗 2 支")

func test_powered_rail_follows_power_and_minecart_boosts_and_trips_detector() -> void:
	_begin()
	Mc.world.fill(Vector3i(2, 64, 5), Vector3i(14, 1, 1), Mc.blocks.state(STONE))
	Mc.clock._tick()
	_floor_body(Vector3(2, 64, 5), Vector3(14, 1, 1))
	for x in range(5, 8):
		_place(Vector3i(x, 64, 5), &"minecraft:redstone_block")
	for x in range(2, 16):
		var id := &"minecraft:rail"
		if x >= 5 and x <= 7:
			id = &"minecraft:powered_rail"
		elif x == 8:
			id = &"minecraft:detector_rail"
		_place(Vector3i(x, 65, 5), id, {&"axis": "x"})
	_settle()
	_ticks(3)
	for x in range(5, 8):
		assert_eq(_flag(Vector3i(x, 65, 5), &"powered"), true, "充能轨 %d 随电源点亮" % x)
	assert_false(_flag(Vector3i(2, 65, 5), &"powered"), "普通铁轨无 powered 态")
	assert_gt(_Redstone.weak_power_at(Vector3i(5, 65, 5)), 0, "充能轨格被红石块充能")
	var cart: McEntity = Mc.entities.spawn(&"minecraft:minecart", Vector3(2.5, 65.1, 5.5), {})
	assert_not_null(cart, "矿车实体生成")
	if cart == null:
		return
	assert_eq(cart.def.physics_kind, &"rail", "矿车物理类型 = rail")
	var x0 := cart.global_position.x
	await FX.push_ticks(self, 4)
	assert_almost_eq(cart.global_position.x, x0, 0.01, "未推不动")
	assert_true(_Runtime.push_cart(cart, Vector3(0.3, 0, 0.9)), "斜向推车")
	assert_true(cart.data.has("ride_drive"), "推车写入 ride_drive")
	await FX.push_ticks(self, 4)
	assert_gt(cart.global_position.x, x0 + 0.5, "推车沿铁轨轴向 x 前进")
	assert_almost_eq(cart.global_position.z, 5.5, 0.01, "铁轨约束横向：z 不变")
	await FX.push_ticks(self, 12)
	var x1 := cart.global_position.x
	await FX.push_ticks(self, 4)
	var speed := (cart.global_position.x - x1) / 4.0
	assert_gt(speed, 0.35, "充能轨加速至 rail_max_speed 附近（%.2f 格每刻）" % speed)
	var tripped := false
	for i in range(20):
		await FX.push_ticks(self, 1)
		if _flag(Vector3i(8, 65, 5), &"powered"):
			tripped = true
	assert_true(tripped, "矿车经过探测轨 → 探测轨充能")
	assert_gt(cart.global_position.x, 9.0, "矿车已驶过探测轨")
	for i in range(20):
		await FX.push_ticks(self, 1)
	assert_false(_flag(Vector3i(8, 65, 5), &"powered"), "矿车离开 → 探测轨归零")

func test_minecart_item_places_cart_and_use_pushes() -> void:
	_begin()
	Mc.world.fill(Vector3i(4, 64, 6), Vector3i(8, 1, 1), Mc.blocks.state(STONE))
	for x in range(4, 12):
		_place(Vector3i(x, 65, 6), &"minecraft:rail", {&"axis": "x"})
	var p := FX.make_player(self, Vector3(6.5, 66, 9.5))
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:minecart", 1))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:minecart", 1))
	p.selected_slot = 0
	var rail := Vector3i(6, 65, 6)
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.block_pos = rail
	hit.block = Mc.world.get_block(rail)
	hit.normal = Vector3.UP
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(bool(use_item.call(p, p.inventory.get_slot(p.selected_slot), hit)), "矿车物品对铁轨使用")
	assert_eq(_count(&"minecraft:minecart"), 1, "矿车实体出现")
	assert_eq(p.inventory.count_of(&"minecraft:minecart"), 1, "物品消耗 1")
	p.selected_slot = 1
	var below := McRayHit.new()
	below.hit_kind = &"block"
	below.block_pos = Vector3i(4, 64, 6)
	below.block = Mc.world.get_block(below.block_pos)
	below.normal = Vector3.UP
	assert_true(bool(use_item.call(p, p.inventory.get_slot(p.selected_slot), below)), "对铁轨下方方块使用")
	assert_eq(_count(&"minecraft:minecart"), 2, "落到相邻铁轨格")
	assert_eq(p.inventory.count_of(&"minecraft:minecart"), 0, "第二件物品消耗")
	var miss := McRayHit.new()
	miss.hit_kind = &"block"
	miss.block_pos = Vector3i(4, 64, 8)
	miss.block = Mc.world.get_block(miss.block_pos)
	miss.normal = Vector3.UP
	assert_false(bool(use_item.call(p, p.inventory.get_slot(p.selected_slot), miss)), "对非铁轨方块不生成矿车")
	var cart := _find(&"minecraft:minecart")
	assert_not_null(cart, "找到矿车")
	if cart == null:
		return
	var use_hit := McRayHit.new()
	use_hit.hit_kind = &"entity"
	use_hit.entity = cart
	cart.data.erase("ride_drive")
	assert_true(p._try_use(use_hit), "右键矿车被消费")
	assert_true(cart.data.has("ride_drive"), "右键矿车 = 推车")

func test_chunk_ready_scan_registers_components_and_layer_switch_clears() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	_place(Vector3i(5, 64, 5), &"minecraft:stone_pressure_plate")
	_place(Vector3i(6, 64, 5), &"minecraft:hopper")
	_ticks(3)
	assert_eq(_rt().active_count(), 0, "未经扫描未登记")
	Mc.world._notify_ready(Vector2i.ZERO)
	_ticks(3)
	assert_eq(_rt().active_count(), 2, "chunk_ready 扫描登记压力板与漏斗")
	assert_true(Mc.world.switch_layer(&"nether"), "切层")
	assert_eq(_rt().active_count(), 0, "切层清空常驻件")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回")
	_ticks(4)
	assert_eq(_rt().active_count(), 2, "切回后重扫已加载列")

func _swap(pos: Vector3i, block: McBlockState) -> void:
	assert_true(Mc.world.edit(pos, block, &"pack"), "运行期改格 %s → %s" % [str(pos), block.def_id])

func test_lever_through_wire_opens_and_closes_door_trapdoor_and_gate() -> void:
	_begin()
	_place(Vector3i(3, 64, 4), LEVER)
	for x in range(4, 7):
		_place(Vector3i(x, 64, 4), WIRE)
	_place(Vector3i(7, 64, 4), DOOR, {&"facing": "north", &"half": "lower"})
	_place(Vector3i(7, 65, 4), DOOR, {&"facing": "north", &"half": "upper"})
	_place(Vector3i(5, 64, 5), TRAPDOOR, {&"facing": "north", &"half": "bottom"})
	_place(Vector3i(6, 64, 3), GATE, {&"facing": "east"})
	var lever := Vector3i(3, 64, 4)
	var tail := Vector3i(6, 64, 4)
	var cells: Array[Vector3i] = [Vector3i(7, 64, 4), Vector3i(7, 65, 4),
		Vector3i(5, 64, 5), Vector3i(6, 64, 3)]
	_settle()
	_ticks(2)
	assert_eq(_num(tail, &"power"), 0, "开局线不带电")
	for c in cells:
		assert_false(_flag(c, OPEN), "开局关着 %s" % str(c))
	assert_true(_use(lever), "右键拉杆")
	_ticks(3)
	assert_gt(_num(tail, &"power"), 0, "线尾带电")
	for c in cells:
		assert_true(_flag(c, OPEN), "拉杆 → 红石线 → 打开 %s" % str(c))
	assert_true(_use(lever), "再右键拉杆")
	_ticks(3)
	assert_eq(_num(tail, &"power"), 0, "线尾归零")
	for c in cells:
		assert_false(_flag(c, OPEN), "断电 → 关上 %s" % str(c))

func test_facing_and_half_matrix_opens_and_closes_each_kind() -> void:
	_begin()
	var spots: Array = []
	for i in range(8):
		var x := 2 + i
		var face: String = FACES[i % 4]
		_place(Vector3i(x, 64, 2), DOOR, {&"facing": face, &"half": "lower"})
		_place(Vector3i(x, 65, 2), DOOR, {&"facing": face, &"half": "upper"})
		_place(Vector3i(x, 64, 6), TRAPDOOR,
			{&"facing": face, &"half": "bottom" if i < 4 else "top"})
		spots.append({"cells": [Vector3i(x, 64, 2), Vector3i(x, 65, 2)],
			"src": Vector3i(x, 64 if i < 4 else 65, 3)})
		spots.append({"cells": [Vector3i(x, 64, 6)], "src": Vector3i(x, 64, 7)})
		if i < 4:
			_place(Vector3i(x, 64, 10), GATE, {&"facing": face})
			spots.append({"cells": [Vector3i(x, 64, 10)], "src": Vector3i(x, 64, 11)})
	assert_eq(spots.size(), 20, "布景：门 8（朝向 × 供电半格）+ 活板门 8（朝向 × 半格）+ 栅栏门 4（朝向）")
	_settle()
	_ticks(2)
	for s: Dictionary in spots:
		for c: Vector3i in s["cells"]:
			assert_false(_flag(c, OPEN), "开局关着 %s" % str(c))
	for s: Dictionary in spots:
		_swap(s["src"], Mc.blocks.state(SOURCE))
	_ticks(3)
	for s: Dictionary in spots:
		for c: Vector3i in s["cells"]:
			assert_true(_flag(c, OPEN), "供电后打开 %s" % str(c))
	for s: Dictionary in spots:
		_swap(s["src"], McBlockState.new())
	_ticks(3)
	for s: Dictionary in spots:
		for c: Vector3i in s["cells"]:
			assert_false(_flag(c, OPEN), "断电后关上 %s" % str(c))

func test_repeater_delay_holds_door_open_then_lets_it_close() -> void:
	_begin()
	for x in range(3, 6):
		_place(Vector3i(x, 64, 14), STONE)
	_place(Vector3i(3, 65, 14), LEVER)
	_place(Vector3i(4, 65, 14), REPEATER, {&"facing": "east", &"delay": 4})
	_place(Vector3i(5, 65, 14), DOOR, {&"facing": "north", &"half": "lower"})
	_place(Vector3i(5, 66, 14), DOOR, {&"facing": "north", &"half": "upper"})
	var lever := Vector3i(3, 65, 14)
	var rep := Vector3i(4, 65, 14)
	var lower := Vector3i(5, 65, 14)
	var upper := Vector3i(5, 66, 14)
	_settle()
	_ticks(2)
	assert_false(_flag(rep, &"powered"), "开局中继器未充能")
	assert_true(_use(lever), "右键拉杆")
	_ticks(16)
	assert_true(_flag(rep, &"powered"), "延迟后中继器充能")
	assert_true(_flag(lower, OPEN) and _flag(upper, OPEN), "中继器 → 门开")
	assert_true(_use(lever), "再右键拉杆")
	var trace: Array = []
	for i in range(18):
		_ticks(1)
		trace.append([_flag(rep, &"powered"), _flag(lower, OPEN)])
	var off := -1
	for i in range(trace.size()):
		if not bool(trace[i][0]):
			off = i
			break
	assert_gte(off, 8, "中继器延迟期间保持输出：断电 8 刻（档位 4 × 2 刻）后才翻转 %s" % str(trace))
	assert_lte(off, 10, "延迟走完就翻转（实测第 %d 刻）" % off)
	if off < 0:
		return
	for i in range(off):
		assert_true(bool(trace[i][1]), "第 %d 刻门仍开着（随中继器输出）" % i)
	var closed_at := -1
	for i in range(off, trace.size()):
		if not bool(trace[i][1]):
			closed_at = i
			break
	assert_gt(closed_at, -1, "中继器翻转后门关上")
	if closed_at < 0:
		return
	assert_lte(closed_at - off, 1, "最迟在中继器翻转的下一刻门关上（off=%d closed=%d）" % [off, closed_at])
	for i in range(closed_at, trace.size()):
		assert_false(bool(trace[i][1]), "关上后保持关着（第 %d 刻）" % i)
	assert_false(_flag(upper, OPEN), "上下半格一起关上")

func test_fence_gate_toggles_by_hand() -> void:
	_begin()
	_place(Vector3i(6, 64, 4), GATE, {&"facing": "east"})
	var gate := Vector3i(6, 64, 4)
	_settle()
	assert_false(_flag(gate, OPEN), "开局关着")
	assert_true(_use(gate), "右键栅栏门被消费")
	_ticks(1)
	assert_true(_flag(gate, OPEN), "右键打开")
	assert_eq(str(_prop(gate, &"facing")), "east", "朝向不变")
	assert_true(_use(gate), "再右键栅栏门")
	_ticks(1)
	assert_false(_flag(gate, OPEN), "再右键关上")

func test_door_closed_by_hand_while_powered_stays_closed_until_repowered() -> void:
	_begin()
	_place(Vector3i(4, 64, 4), STONE)
	_place(Vector3i(4, 65, 4), LEVER)
	_place(Vector3i(5, 64, 4), DOOR, {&"facing": "north", &"half": "lower"})
	_place(Vector3i(5, 65, 4), DOOR, {&"facing": "north", &"half": "upper"})
	var lever := Vector3i(4, 65, 4)
	var lower := Vector3i(5, 64, 4)
	var upper := Vector3i(5, 65, 4)
	_settle()
	_use(lever)
	_ticks(3)
	assert_true(_flag(lower, OPEN) and _flag(upper, OPEN), "前置：通电后门开")
	assert_true(_use(lower), "带电时右键门")
	_ticks(3)
	assert_false(_flag(lower, OPEN) or _flag(upper, OPEN), "带电期间被手动关上后不自己弹开")
	assert_true(_use(lever), "断电")
	_ticks(3)
	assert_false(_flag(lower, OPEN), "断电后仍关着")
	assert_true(_use(lever), "重新通电")
	_ticks(3)
	assert_true(_flag(lower, OPEN) and _flag(upper, OPEN), "新的上升沿才重开")

func test_lever_primes_tnt_then_fuse_counts_down_to_explosion() -> void:
	_begin()
	var rules := FX.push_rules({"tnt_fuse_ticks": 4})
	_place(Vector3i(6, 64, 6), TNT)
	_place(Vector3i(5, 64, 6), LEVER)
	_place(Vector3i(6, 64, 8), STONE)
	_place(Vector3i(6, 64, 15), STONE)
	var lever := Vector3i(5, 64, 6)
	var cell := Vector3i(6, 64, 6)
	var blasts: Array = []
	var sub: int = Mc.events.on(&"explosion", func(center: Vector3, power: float) -> void:
		blasts.append([center, power]))
	_settle()
	_ticks(2)
	assert_eq(Mc.world.get_block(cell).def_id, TNT, "开局 TNT 方块还在")
	assert_eq(_count(TNT), 0, "开局没有 TNT 实体")
	assert_true(_use(lever), "右键拉杆")
	var lit := -1
	var boom := -1
	var fuse0 := -1
	for i in range(10):
		_ticks(1)
		if lit < 0 and _count(TNT) > 0:
			lit = i
			var ent := _find(TNT)
			fuse0 = int(ent.data.get("fuse", -1)) if ent != null else -1
		if lit >= 0 and boom < 0 and _count(TNT) == 0:
			boom = i
	assert_gt(lit, -1, "充能后出现带引信的 TNT 实体")
	assert_gt(boom, lit, "引信走完后实体销毁（lit=%d boom=%d）" % [lit, boom])
	if lit < 0 or boom <= lit:
		Mc.events.off(sub)
		FX.pop_rules(rules)
		return
	assert_true(Mc.world.get_block(cell).is_air(), "TNT 方块换成实体")
	assert_eq(fuse0, 4, "引信来自 rule tnt_fuse_ticks（4）")
	assert_eq(boom - lit, 4, "实体存在 4 刻后爆炸")
	assert_eq(blasts.size(), 1, "爆炸事件恰 1 次")
	if blasts.size() == 1:
		assert_almost_eq(float(blasts[0][1]), 4.0, 0.0001, "爆炸威力 = rule tnt_power")
	assert_true(Mc.world.get_block(Vector3i(6, 64, 8)).is_air(), "2 格外石头被炸掉")
	assert_eq(Mc.world.get_block(Vector3i(6, 64, 15)).def_id, STONE, "9 格外石头幸存")
	Mc.events.off(sub)
	FX.pop_rules(rules)

func test_redstone_activate_hook_is_asked_first_and_true_means_handled() -> void:
	_begin()
	var rules := FX.push_rules({"redstone_reactors": {
		"minecraft:oak_trapdoor": {"prop": "open", "mode": "follow"}}})
	_place(Vector3i(6, 64, 12), TRAPDOOR, {&"facing": "north", &"half": "bottom"})
	_place(Vector3i(7, 64, 12), STONE)
	var trap := Vector3i(6, 64, 12)
	var src := Vector3i(8, 64, 12)
	var calls: Array = []
	var h := Mc.hooks.set_hook(&"redstone_activate",
		func(pos: Vector3i, state: McBlockState, power: int, prev_power: int) -> bool:
			calls.append([pos, state, power, prev_power])
			return prev_power > 0)
	_settle()
	_swap(src, Mc.blocks.state(SOURCE))
	_ticks(3)
	assert_eq(calls.size(), 1, "上升沿调钩子 1 次")
	if calls.size() == 1:
		assert_eq(calls[0][0], trap, "① pos = 反应方所在格")
		assert_true(calls[0][1] is McBlockState and (calls[0][1] as McBlockState).def_id == TRAPDOOR,
			"② state = 反应方当时的状态")
		assert_true(calls[0][2] is int and int(calls[0][2]) == 15, "③ power = 本刻强度 15")
		assert_true(calls[0][3] is int and int(calls[0][3]) == 0, "④ prev_power = 0")
	assert_true(_flag(trap, OPEN), "钩子返回 false → 查表把 open 置为带电")
	_swap(src, McBlockState.new())
	_ticks(3)
	assert_eq(calls.size(), 2, "下降沿再调 1 次")
	if calls.size() == 2:
		assert_true(int(calls[1][2]) == 0 and int(calls[1][3]) == 15, "下降沿 power 0 / prev_power 15")
	assert_true(_flag(trap, OPEN), "钩子返回 true = 已处理，引擎不再改方块")
	Mc.hooks.reset(h)
	FX.pop_rules(rules)

func test_reactors_stay_silent_unregistered_and_table_applies_when_hook_declines() -> void:
	_begin()
	var none := FX.push_rules({"redstone_reactors": {}})
	var trap := Vector3i(6, 64, 9)
	var tnt := Vector3i(6, 64, 6)
	var trap_src := trap + Vector3i(1, 0, 0)
	var tnt_src := tnt + Vector3i(1, 0, 0)
	_place(trap, TRAPDOOR, {&"facing": "north", &"half": "bottom"})
	_place(tnt, TNT)
	_place(trap_src, SOURCE)
	_place(tnt_src, SOURCE)
	_settle()
	_ticks(3)
	assert_false(_flag(trap, OPEN), "未登记：红石块旁的活板门不动")
	assert_eq(Mc.world.get_block(tnt).def_id, TNT, "未登记：红石块旁的 TNT 不点燃")
	assert_eq(_count(TNT), 0, "未登记：没有 TNT 实体")
	var declines := Mc.hooks.set_hook(&"redstone_activate",
		func(_pos: Vector3i, _state: McBlockState, _power: int, _prev: int) -> bool:
			return false)
	FX.pop_rules(none)
	_swap(trap_src, McBlockState.new())
	_swap(tnt_src, McBlockState.new())
	_ticks(3)
	_swap(trap_src, Mc.blocks.state(SOURCE))
	_swap(tnt_src, Mc.blocks.state(SOURCE))
	_ticks(3)
	assert_true(_flag(trap, OPEN), "登记后：钩子不处理 → 查表把 open 置为带电")
	assert_eq(Mc.world.get_block(tnt).def_id, TNT, "只登记给钩子的方块：钩子不处理 → 引擎不改方块")
	Mc.hooks.reset(declines)

func test_toggle_mode_flips_only_on_rising_edge() -> void:
	_begin()
	var rules := FX.push_rules({"redstone_reactors": {
		"minecraft:oak_fence_gate": {"prop": "open", "mode": "toggle"}}})
	_place(Vector3i(6, 64, 3), GATE, {&"facing": "east"})
	var gate := Vector3i(6, 64, 3)
	var src := Vector3i(7, 64, 3)
	var declines := Mc.hooks.set_hook(&"redstone_activate",
		func(_pos: Vector3i, _state: McBlockState, _power: int, _prev: int) -> bool:
			return false)
	_settle()
	_swap(src, Mc.blocks.state(SOURCE))
	_ticks(3)
	assert_true(_flag(gate, OPEN), "上升沿翻转：开")
	_swap(src, McBlockState.new())
	_ticks(3)
	assert_true(_flag(gate, OPEN), "下降沿不翻转：仍开")
	_swap(src, Mc.blocks.state(SOURCE))
	_ticks(3)
	assert_false(_flag(gate, OPEN), "第二个上升沿再翻转：关")
	Mc.hooks.reset(declines)
	FX.pop_rules(rules)

func test_reactor_edge_memory_is_per_block_kind() -> void:
	_begin()
	var cell := Vector3i(6, 64, 9)
	var src := Vector3i(7, 64, 9)
	_place(cell, TNT)
	_place(src, SOURCE)
	var declines := Mc.hooks.set_hook(&"redstone_activate",
		func(_pos: Vector3i, _state: McBlockState, _power: int, _prev: int) -> bool:
			return false)
	_settle()
	_ticks(3)
	assert_eq(Mc.world.get_block(cell).def_id, TNT, "前置：钩子不处理，带电的 TNT 方块留在原地")
	_swap(cell, Mc.blocks.state(TRAPDOOR, {&"facing": "north", &"half": "bottom"}))
	_ticks(3)
	assert_true(_flag(cell, OPEN), "换成活板门：对它来说是新的上升沿 → 打开")
	Mc.hooks.reset(declines)

func test_tnt_is_activated_but_does_not_conduct() -> void:
	_begin()
	var lever := Vector3i(5, 64, 6)
	var tnt := Vector3i(6, 64, 6)
	var lamp := Vector3i(7, 64, 6)
	_place(tnt, TNT)
	_place(lever, LEVER)
	_place(lamp, LAMP)
	var calls: Array = []
	var declines := Mc.hooks.set_hook(&"redstone_activate",
		func(pos: Vector3i, _state: McBlockState, power: int, _prev: int) -> bool:
			calls.append([pos, power])
			return false)
	_settle()
	_ticks(2)
	assert_true(_use(lever), "右键拉杆")
	_ticks(3)
	assert_eq(calls, [[tnt, 15]] as Array, "TNT 本身被激活：钩子收到它的上升沿")
	assert_eq(Mc.world.get_block(tnt).def_id, TNT, "钩子不处理，TNT 方块留在原地")
	assert_true(_Redstone.is_powered(tnt), "静态求值：TNT 带电")
	assert_false(_Redstone.is_powered(lamp), "静态求值：TNT 不导电，隔壁不带电")
	_swap(Vector3i(8, 64, 6), Mc.blocks.state(STONE))
	_ticks(3)
	assert_false(_flag(lamp, &"lit"), "隔壁被唤醒重算后灯仍不亮")
	Mc.hooks.reset(declines)

func test_nonconductor_table_stops_conduction_by_tag_and_by_id() -> void:
	_begin()
	var lever := Vector3i(4, 65, 4)
	var direct := Vector3i(3, 65, 4)
	var via_block := Vector3i(5, 64, 4)
	_place(Vector3i(4, 64, 4), STONE)
	_place(lever, LEVER)
	_place(direct, LAMP)
	_place(via_block, LAMP)
	_settle()
	_use(lever)
	_ticks(3)
	assert_true(_flag(via_block, &"lit"), "前置：石块导电，隔石块的灯亮")
	_use(lever)
	_ticks(3)
	assert_false(_flag(via_block, &"lit"), "前置：断电后灯灭")
	var by_tag := FX.push_rules({"redstone_nonconductors": ["#minecraft:mineable/pickaxe"]})
	_use(lever)
	_ticks(3)
	assert_true(_flag(direct, &"lit"), "直接挨着拉杆的灯照常亮")
	assert_false(_flag(via_block, &"lit"), "按标签登记的非导体：隔石块的灯不亮")
	assert_false(_Redstone.is_powered(via_block), "静态求值：石块不再把强充能传过去")
	_use(lever)
	_ticks(3)
	FX.pop_rules(by_tag)
	_use(lever)
	_ticks(3)
	assert_true(_flag(via_block, &"lit"), "表撤回后石块恢复导电")
	_use(lever)
	_ticks(3)
	var by_id := FX.push_rules({"redstone_nonconductors": ["minecraft:stone"]})
	_use(lever)
	_ticks(3)
	assert_false(_flag(via_block, &"lit"), "按 id 登记的非导体：隔石块的灯不亮")
	_use(lever)
	_ticks(3)
	FX.pop_rules(by_id)

func _rule(name: StringName) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, null) if cb.is_valid() else null

func _now() -> int:
	return int(Mc.clock.tick_count)

func _tick_list(pos: Vector3i) -> Array:
	var v: Variant = Mc.world.get_block_data(pos).get(TICK_KEY, [])
	return v if v is Array else []

func _pending(pos: Vector3i, kind: String) -> Dictionary:
	for t_v: Variant in _tick_list(pos):
		if t_v is Dictionary and String((t_v as Dictionary).get("kind", "")) == kind:
			return t_v
	return {}

func _at(pos: Vector3i, kind: String) -> int:
	return int(_pending(pos, kind).get("at", -1))

func _commit_loaded() -> void:
	for c_v: Variant in Mc.world._columns.keys():
		var col: Variant = Mc.world._columns[c_v]
		if col != null and col.state < _Column._GENERATED:
			col.state = _Column._GENERATED
	Mc.world._notify_ready(Vector2i.ZERO)

func _save_and_load(pending_ticks: int = 0) -> void:
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "存档写盘")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "读档")
	_ticks(pending_ticks)
	_commit_loaded()

func _wide_world(cols: int) -> void:
	_begin()
	for cx in range(1, cols):
		assert_not_null(Mc.world._gen_chunk(cx, 0), "空列 %d 已生成" % cx)
		assert_true(Mc.world.edit(Vector3i(cx * 16, 63, 0), Mc.blocks.state(STONE), &"pack"),
			"第 %d 列标记为已改动，存档才会写它" % cx)
	_ticks(6)
	assert_eq(_rt().dirty_count(), 0, "前置：布景余波已清")

func _place_torch_inverter(dx: int = 0) -> void:
	_place(Vector3i(8 + dx, 64, 4), STONE)
	_place(Vector3i(8 + dx, 65, 4), LEVER)
	_place(Vector3i(8 + dx, 64, 5), STONE)
	_place(Vector3i(8 + dx, 65, 5), TORCH)
	_place(Vector3i(9 + dx, 65, 5), LAMP)

func _place_observer_rig() -> void:
	_place(Vector3i(13, 64, 8), STONE)
	_place(Vector3i(12, 65, 8), OBSERVER, {&"facing": "east"})
	_place(Vector3i(13, 65, 8), LAMP)

func _strip_ticks(cells: Dictionary) -> int:
	var n := 0
	for key_v: Variant in cells.keys():
		var cell: Variant = cells[key_v]
		if cell is Dictionary and (cell as Dictionary).has(TICK_KEY):
			(cell as Dictionary).erase(TICK_KEY)
			n += 1
	return n

func test_torch_timer_resumes_after_save_and_load() -> void:
	_wide_world(6)
	_place_torch_inverter(FAR)
	var torch := Vector3i(8 + FAR, 65, 5)
	var lamp := Vector3i(9 + FAR, 65, 5)
	Mc.world._notify_ready(FAR_CHUNK)
	_ticks(2)
	assert_true(_flag(torch, &"lit"), "前置：火把点亮")
	assert_true(_use(Vector3i(8 + FAR, 65, 4)), "右键拉杆")
	_ticks(2)
	var due := _now() + 2
	assert_true(_flag(torch, &"lit"), "前置：翻转中，延迟未到")
	assert_eq(_at(torch, "torch"), due, "未到点的计时写进方块数据 mc:tick")
	await _save_and_load()
	assert_eq(_now(), due - 2, "读档后 tick_count 续上：剩余 2 刻")
	assert_eq(_at(torch, "torch"), due, "读档后到点刻原样恢复")
	_ticks(1)
	assert_true(_flag(torch, &"lit"), "读档后第 1 刻：剩余 1 刻，未熄")
	_ticks(1)
	assert_false(_flag(torch, &"lit"), "读档后第 2 刻：按时熄灭（这一列还没被重新扫描）")
	assert_eq(_tick_list(torch).size(), 0, "到点后计时清掉")
	_ticks(3)
	assert_false(_flag(lamp, &"lit"), "灯随之熄灭")

func test_repeater_timer_resumes_after_save_and_load() -> void:
	_begin()
	for x in range(3, 6):
		_place(Vector3i(x, 64, 14), STONE)
	_place(Vector3i(3, 65, 14), LEVER)
	_place(Vector3i(4, 65, 14), REPEATER, {&"facing": "east", &"delay": 4})
	_place(Vector3i(5, 65, 14), LAMP)
	var rep := Vector3i(4, 65, 14)
	var lamp := Vector3i(5, 65, 14)
	_settle()
	_ticks(2)
	assert_true(_use(Vector3i(3, 65, 14)), "右键拉杆")
	_ticks(2)
	var due := _now() + 8
	assert_false(_flag(rep, &"powered"), "前置：延迟未到")
	assert_eq(_at(rep, "repeater"), due, "档位 4 的中继器排了 8 刻后的计时")
	await _save_and_load()
	assert_eq(_at(rep, "repeater"), due, "读档后到点刻原样恢复")
	_ticks(7)
	assert_false(_flag(rep, &"powered"), "读档后 7 刻：剩余 1 刻，未翻转")
	_ticks(1)
	assert_true(_flag(rep, &"powered"), "读档后第 8 刻：按时翻转")
	_ticks(2)
	assert_true(_flag(lamp, &"lit"), "灯随后点亮")

func test_button_timer_resumes_after_save_and_load() -> void:
	_begin()
	_place(Vector3i(5, 65, 8), STONE)
	_place(Vector3i(5, 65, 7), LAMP)
	_place(Vector3i(4, 65, 8), BUTTON, {&"facing": "west"})
	var btn := Vector3i(4, 65, 8)
	var lamp := Vector3i(5, 65, 7)
	_settle()
	assert_true(_use(btn), "右键按钮")
	_ticks(3)
	assert_true(_flag(btn, &"powered"), "前置：按钮按下")
	var due := _now() + 19
	assert_eq(_at(btn, "button"), due, "按钮排了 redstone_button_ticks 后弹起的计时")
	await _save_and_load()
	assert_true(_flag(btn, &"powered"), "读档后按钮仍按下")
	assert_eq(_at(btn, "button"), due, "读档后到点刻原样恢复")
	_ticks(18)
	assert_true(_flag(btn, &"powered"), "读档后 18 刻：剩余 1 刻，仍按下")
	_ticks(1)
	assert_false(_flag(btn, &"powered"), "读档后第 19 刻：按时弹起")
	_ticks(3)
	assert_false(_flag(lamp, &"lit"), "灯随后熄灭")

func test_observer_mid_pulse_finishes_after_save_and_load() -> void:
	_begin()
	_place_observer_rig()
	var obs := Vector3i(12, 65, 8)
	var lamp := Vector3i(13, 65, 8)
	_settle()
	_ticks(2)
	assert_false(_flag(obs, &"powered"), "前置：侦测器静默")
	_swap(Vector3i(11, 65, 8), Mc.blocks.state(STONE))
	_ticks(4)
	assert_true(_flag(obs, &"powered"), "前置：脉冲中")
	var due := _now() + 2
	assert_eq(_at(obs, "observer_off"), due, "脉冲归零的计时在方块数据里")
	await _save_and_load()
	assert_true(_flag(obs, &"powered"), "读档后仍在脉冲中")
	assert_eq(_at(obs, "observer_off"), due, "读档后归零计时的到点刻原样恢复")
	_ticks(1)
	assert_true(_flag(obs, &"powered"), "读档后第 1 刻：仍在脉冲中")
	_ticks(1)
	assert_false(_flag(obs, &"powered"), "读档后第 2 刻：按时归零")
	_ticks(3)
	assert_false(_flag(lamp, &"lit"), "灯随后熄灭")
	_ticks(10)
	assert_false(_flag(obs, &"powered"), "之后不再卡在已输出")

func test_observer_pending_pulse_fires_on_time_after_save_and_load() -> void:
	_begin()
	_place_observer_rig()
	var obs := Vector3i(12, 65, 8)
	_settle()
	_ticks(2)
	_swap(Vector3i(11, 65, 8), Mc.blocks.state(STONE))
	_ticks(2)
	assert_false(_flag(obs, &"powered"), "前置：已侦测到变化，延迟未到")
	var due := _now() + 2
	assert_eq(_at(obs, "observer_on"), due, "起脉冲的计时在方块数据里")
	await _save_and_load()
	assert_eq(_at(obs, "observer_on"), due, "读档后起脉冲计时的到点刻原样恢复")
	_ticks(1)
	assert_false(_flag(obs, &"powered"), "读档后第 1 刻：未输出")
	_ticks(1)
	assert_true(_flag(obs, &"powered"), "读档后第 2 刻：按时输出")
	_ticks(3)
	assert_false(_flag(obs, &"powered"), "脉冲照常在 redstone_observer_pulse_ticks 后结束")

func test_pending_timer_waits_for_its_column_to_load() -> void:
	_wide_world(6)
	_place_torch_inverter(FAR)
	var torch := Vector3i(8 + FAR, 65, 5)
	Mc.world._notify_ready(FAR_CHUNK)
	_ticks(2)
	assert_true(_use(Vector3i(8 + FAR, 65, 4)), "右键拉杆")
	_ticks(2)
	var due := _now() + 2
	await _save_and_load(4)
	assert_true(Mc.clock.tick_count > due, "前置：读档后列未就绪的几刻已越过到点刻")
	assert_eq(_at(torch, "torch"), due, "列未就绪时到点的计时留在方块数据里，不被吃掉")
	_ticks(1)
	assert_false(_flag(torch, &"lit"), "列就绪后的第一刻补上：火把熄灭")
	assert_eq(_tick_list(torch).size(), 0, "补上后计时清掉")

func test_pending_timer_survives_layer_switch() -> void:
	_wide_world(6)
	_place_torch_inverter(FAR)
	var torch := Vector3i(8 + FAR, 65, 5)
	Mc.world._notify_ready(FAR_CHUNK)
	_ticks(2)
	assert_true(_use(Vector3i(8 + FAR, 65, 4)), "右键拉杆")
	_ticks(2)
	var due := _now() + 2
	assert_eq(_at(torch, "torch"), due, "前置：计时在方块数据里")
	assert_true(Mc.world.switch_layer(&"nether"), "切到下界")
	assert_false(Mc.world.is_loaded(Vector2i.ZERO), "前置：主世界的列不在活动表")
	assert_eq(_tick_list(torch).size(), 0, "下界同坐标没有这份计时")
	assert_true(Mc.world.switch_layer(&"overworld"), "切回主世界")
	assert_eq(_at(torch, "torch"), due, "切回后挂起的计时还在")
	_ticks(1)
	assert_true(_flag(torch, &"lit"), "切回后第 1 刻：未熄")
	_ticks(1)
	assert_false(_flag(torch, &"lit"), "切回后第 2 刻：按时熄灭（重扫每刻 2 列，还没排到这一列）")

func test_save_without_pending_ticks_loads_and_converges_by_rescan() -> void:
	_begin()
	_place_torch_inverter()
	var torch := Vector3i(8, 65, 5)
	_settle()
	_ticks(2)
	assert_true(_use(Vector3i(8, 65, 4)), "右键拉杆")
	_ticks(2)
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "存档写盘")
	var path := "user://mc/slot%d/meta.json" % SLOT
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(path))
	assert_eq(int(meta.get("format", 0)), 2, "存档格式号不变")
	var frag: Dictionary = (meta.get("fragments", {}) as Dictionary).get("mc:block_data", {})
	assert_eq(int(frag.get("version", 0)), 1, "方块数据片段版本不变")
	var cells: Dictionary = frag.get("data", {})
	assert_gt(_strip_ticks(cells), 0, "前置：写盘的方块数据里有 mc:tick，已按旧引擎写法抹掉")
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(JSON.stringify(meta))
	f.close()
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "没有 mc:tick 的存档照常读出")
	_commit_loaded()
	assert_eq(_tick_list(torch).size(), 0, "读档后没有挂起的计时")
	_ticks(4)
	assert_false(_flag(torch, &"lit"), "重扫发现该熄：按新延迟收敛")
	assert_eq(_rt().timer_count(), 0, "收敛后没有残留计时")

func test_timer_follows_block_data_to_a_new_cell() -> void:
	_begin()
	_place_torch_inverter(0)
	_place_torch_inverter(5)
	var a := Vector3i(8, 65, 5)
	var b := Vector3i(13, 65, 5)
	_settle()
	_ticks(2)
	assert_true(_use(Vector3i(8, 65, 4)), "右键拉杆 A")
	_ticks(2)
	var due := _at(a, "torch")
	assert_eq(due, _now() + 2, "前置：火把 A 的计时已排，剩 2 刻")
	Mc.world.set_block_data(b, Mc.world.get_block_data(a))
	_swap(a, McBlockState.new())
	_rt().wake(b)
	assert_eq(_at(b, "torch"), due, "前置：带着计时的方块数据落到火把 B 所在格")
	assert_true(_use(Vector3i(13, 65, 4)), "右键拉杆 B")
	_ticks(1)
	assert_true(_flag(b, &"lit"), "第 1 刻：拉杆 B 刚扳动，火把 B 未熄")
	_ticks(1)
	assert_false(_flag(b, &"lit"), "第 2 刻：按数据里原来的到点刻熄灭，不重新排一份完整延迟")
	assert_eq(_tick_list(b).size(), 0, "到点后计时清掉")

func test_dirty_queue_keeps_every_wake_beyond_old_cap() -> void:
	_begin()
	var cells: Array[Vector3i] = []
	for i in range(1200):
		var pos := Vector3i(i & 15, 66 + (i >> 8), (i >> 4) & 15)
		_place(pos, RAIL, {&"axis": "x"})
		cells.append(pos)
	_ticks(6)
	assert_eq(_rt().dirty_count(), 0, "前置：布景余波已清")
	assert_eq(_rt().active_count(), 0, "前置：铁轨尚未被求值")
	var budget := int(_rule(&"redstone_updates_per_tick"))
	assert_gt(budget, 0, "前置：vanilla 给了每刻求值预算")
	for pos in cells:
		_rt().wake(pos)
	assert_eq(_rt().dirty_count(), 1200, "超过旧上限 1000 的唤醒一条不丢")
	for i in range(4):
		_ticks(1)
		var done := mini(1200, budget * (i + 1))
		assert_eq(_rt().active_count(), done, "第 %d 刻：按预算求值并登记" % (i + 1))
		assert_eq(_rt().dirty_count(), 1200 - done, "第 %d 刻：溢出结转到下一刻" % (i + 1))
	_ticks(1)
	assert_eq(_rt().active_count(), 1200, "第 5 刻：余下的也求值完")
	assert_eq(_rt().dirty_count(), 0, "脏队列清空")

func _moved_count(spots: Array, want: int, msg: String) -> void:
	var bad := 0
	for pair: Array in spots:
		var hopper: McInventory = Mc.world.get_container(pair[0])
		var chest: McInventory = Mc.world.get_container(pair[1])
		if hopper.count_of(DIRT) != 4 - want or chest.count_of(DIRT) != want:
			bad += 1
	assert_eq(bad, 0, msg)

func test_many_hoppers_run_at_full_speed_every_tick() -> void:
	_begin()
	var spots: Array = []
	for x in range(15):
		for z in range(10):
			var chest := Vector3i(x, 64, z)
			var hopper := Vector3i(x, 65, z)
			_place(chest, CHEST)
			_place(hopper, HOPPER, {&"facing": "down"})
			spots.append([hopper, chest])
	_ticks(6)
	assert_eq(_rt().dirty_count(), 0, "前置：布景余波已清")
	assert_eq(_rt().active_count(), 0, "前置：漏斗尚未登记")
	for pair: Array in spots:
		var inv: McInventory = Mc.world.get_container(pair[0])
		inv.set_slot(0, Mc.items.stack(DIRT, 4))
		_rt().wake(pair[0])
	assert_eq(spots.size(), 150, "布景：150 个漏斗各对准一个箱子")
	_ticks(1)
	assert_eq(_rt().active_count(), 150, "150 个漏斗全部登记为常驻件")
	_moved_count(spots, 1, "第 1 刻：150 个漏斗同刻各推 1 件")
	_ticks(7)
	_moved_count(spots, 1, "冷却期的 7 刻里不提前推")
	_ticks(1)
	_moved_count(spots, 2, "第 8 刻：各推第 2 件")
	_ticks(8)
	_moved_count(spots, 3, "第 16 刻：各推第 3 件")
	_ticks(8)
	_moved_count(spots, 4, "第 24 刻：各推完 4 件，不因数量多而降频")

func test_many_pressure_plates_respond_in_the_same_tick() -> void:
	_begin()
	var plates: Array[Vector3i] = []
	for x in range(15):
		for z in range(10):
			var pos := Vector3i(x, 64, z)
			_place(pos, PLATE)
			plates.append(pos)
	_ticks(6)
	for pos in plates:
		_rt().wake(pos)
	_ticks(1)
	assert_eq(_rt().active_count(), 150, "前置：150 块压力板登记为常驻件")
	assert_false(_flag(plates[0], &"powered"), "前置：没人踩")
	var weight := McEntityDef.new()
	weight.id = &"test:plate_weight"
	weight.kind = &"misc"
	weight.physics_kind = &"static"
	var weights: Array = []
	Mc.clock.set_physics_process(false)
	for pos in plates:
		var e := McEntity.new()
		e.def = weight
		e.position = Vector3(pos) + Vector3(0.5, 0, 0.5)
		add_child(e)
		weights.append(e)
	await get_tree().physics_frame
	await get_tree().physics_frame
	Mc.clock.set_physics_process(true)
	_ticks(1)
	var pressed := 0
	for pos in plates:
		if _flag(pos, &"powered"):
			pressed += 1
	for e in weights:
		e.free()
	assert_eq(pressed, 150, "同一刻内 150 块压力板全部按下")
