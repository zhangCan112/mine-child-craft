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
