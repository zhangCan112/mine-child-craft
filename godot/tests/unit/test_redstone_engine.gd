extends GutTest

const RedstoneEngine := preload("res://mc_engine/internal/redstone_engine.gd")
const _Runtime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const PACK: StringName = &"test:rs_blocks"
const WIRE: StringName = &"test:rs_wire"
const RBLOCK: StringName = &"test:rs_block"
const LEVER: StringName = &"test:rs_lever"
const BUTTON: StringName = &"test:rs_button"
const PLATE: StringName = &"test:rs_plate"
const TORCH: StringName = &"test:rs_torch"
const REPEATER: StringName = &"test:rs_repeater"
const COMPARATOR: StringName = &"test:rs_comparator"
const OBSERVER: StringName = &"test:rs_observer"
const LAMP: StringName = &"test:rs_lamp"
const SOLID: StringName = &"test:rs_solid"
const CHEST: StringName = &"test:rs_chest"
const GEM: StringName = &"test:rs_gem"
const SHAPEWIRE: StringName = &"test:rs_wire_shape"
const GLASS: StringName = &"test:rs_glass"
const WIRE_SIDES: Array = ["side", "none", "up"]
const MAX_POWER: int = 15
const DIRS: Array[StringName] = [&"north", &"south", &"west", &"east"]

var _rule_handles: Array[int] = []

func before_each() -> void:
	_register_blocks()

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)
	Mc.blocks._rollback(PACK)

func _register_blocks() -> void:
	Mc.blocks._rollback(PACK)
	Mc.packs._loading_id = PACK
	Mc.blocks._begin_pack(PACK)
	var wire := McBlockDef.new()
	wire.id = WIRE
	wire.properties = {&"power": range(MAX_POWER + 1)}
	Mc.blocks.register(wire)
	var rblock := McBlockDef.new()
	rblock.id = RBLOCK
	Mc.blocks.register(rblock)
	var lever := McBlockDef.new()
	lever.id = LEVER
	lever.properties = {&"powered": [false, true]}
	Mc.blocks.register(lever)
	var button := McBlockDef.new()
	button.id = BUTTON
	button.properties = {&"powered": [false, true]}
	Mc.blocks.register(button)
	var plate := McBlockDef.new()
	plate.id = PLATE
	plate.properties = {&"powered": [false, true]}
	Mc.blocks.register(plate)
	var torch := McBlockDef.new()
	torch.id = TORCH
	Mc.blocks.register(torch)
	var repeater := McBlockDef.new()
	repeater.id = REPEATER
	repeater.properties = {&"facing": ["north", "south", "west", "east"], &"delay": [1, 2, 3, 4]}
	Mc.blocks.register(repeater)
	var comparator := McBlockDef.new()
	comparator.id = COMPARATOR
	comparator.properties = {&"facing": ["north", "south", "west", "east"], &"mode": ["compare", "subtract"]}
	Mc.blocks.register(comparator)
	var observer := McBlockDef.new()
	observer.id = OBSERVER
	observer.properties = {&"facing": ["north", "south", "west", "east"]}
	Mc.blocks.register(observer)
	var lamp := McBlockDef.new()
	lamp.id = LAMP
	Mc.blocks.register(lamp)
	var solid := McBlockDef.new()
	solid.id = SOLID
	Mc.blocks.register(solid)
	var chest := McBlockDef.new()
	chest.id = CHEST
	chest.inventory_size = 4
	Mc.blocks.register(chest)
	var shaped := McBlockDef.new()
	shaped.id = SHAPEWIRE
	shaped.properties = {&"power": range(MAX_POWER + 1)}
	for d: StringName in DIRS:
		shaped.properties[d] = WIRE_SIDES
	Mc.blocks.register(shaped)
	var glass := McBlockDef.new()
	glass.id = GLASS
	glass.light_opacity = 0
	Mc.blocks.register(glass)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""

func _shape_rules(extra: Dictionary = {}) -> Dictionary:
	var t := _rules_table()
	var tags: Dictionary = t[&"redstone_tags"]
	tags[&"wire"] = SHAPEWIRE
	t[&"redstone_wire_connect"] = {"all_sides": ["wire", "block", "lever", "torch"],
		"axial": ["repeater", "comparator"], "facing": ["observer"]}
	t[&"redstone_qc"] = ["piston", "dispenser", "dropper"]
	for k: Variant in extra:
		t[k] = extra[k]
	return t

func _sides(north: String, south: String, west: String, east: String) -> Dictionary:
	return {"north": north, "south": south, "west": west, "east": east}

func _shape_at(pos: Vector3i) -> Dictionary:
	var out := {}
	for d: StringName in DIRS:
		out[String(d)] = str(Mc.world.get_block(pos).get_prop(d))
	return out

func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))

func _rules_table() -> Dictionary:
	return {
		&"redstone_max_power": MAX_POWER,
		&"redstone_torch_delay": 2,
		&"redstone_repeater_unit": 2,
		&"redstone_button_ticks": 20,
		&"redstone_tags": {
			&"wire": WIRE, &"block": RBLOCK, &"lever": LEVER, &"button": BUTTON,
			&"plate": PLATE, &"torch": TORCH, &"repeater": REPEATER,
			&"comparator": COMPARATOR, &"observer": OBSERVER, &"lamp": LAMP,
		},
	}

func _put_columns() -> void:
	for cx in range(4):
		var col := ColumnScript.new(cx, 0)
		col.state = ColumnScript._GENERATED
		Mc.world._put_column(Vector2i(cx, 0), col)

func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"), "落位 %s" % str(pos))

func _set_data(pos: Vector3i, key: String, value: Variant) -> void:
	var data := Mc.world.get_block_data(pos)
	data[key] = value
	Mc.world.set_block_data(pos, data)

func _wire_power(pos: Vector3i) -> int:
	return int(Mc.world.get_block_data(pos).get("power", 0))

func _gem(count: int) -> McStack:
	var s := McStack.new()
	s.item_id = GEM
	s.count = count
	return s

func test_wire_attenuation_and_strong_weak_conduction() -> void:
	_set_rules(_rules_table())
	_put_columns()
	_place(Vector3i(0, 1, 0), RBLOCK)
	for x in range(1, 17):
		_place(Vector3i(x, 1, 0), WIRE)
	var changed := RedstoneEngine.propagate_wire(Vector3i(1, 1, 0))
	assert_eq(_wire_power(Vector3i(1, 1, 0)), MAX_POWER, "第 1 格 15")
	assert_eq(_wire_power(Vector3i(15, 1, 0)), 1, "第 15 格 1")
	assert_eq(_wire_power(Vector3i(16, 1, 0)), 0, "第 16 格 0")
	assert_eq(int(Mc.world.get_block(Vector3i(1, 1, 0)).get_prop(&"power")), MAX_POWER, "power 属性同步写回")
	assert_eq(changed.size(), 15, "变化列表恰 15 格")
	assert_true(changed.has(Vector3i(1, 1, 0)), "变化列表含首格")
	assert_true(changed.has(Vector3i(15, 1, 0)), "变化列表含末格")
	_place(Vector3i(0, 1, 4), LEVER, {&"powered": true})
	_place(Vector3i(1, 1, 4), SOLID)
	_place(Vector3i(2, 1, 4), WIRE)
	_place(Vector3i(1, 1, 3), WIRE)
	_place(Vector3i(1, 1, 5), WIRE)
	RedstoneEngine.propagate_wire(Vector3i(2, 1, 4))
	assert_eq(_wire_power(Vector3i(2, 1, 4)), MAX_POWER, "强充能实心块驱动对侧红石粉")
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 3))
	assert_eq(_wire_power(Vector3i(1, 1, 3)), MAX_POWER, "强充能实心块驱动侧红石粉 A")
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 5))
	assert_eq(_wire_power(Vector3i(1, 1, 5)), MAX_POWER, "强充能实心块驱动侧红石粉 B")
	_place(Vector3i(0, 1, 8), RBLOCK)
	_place(Vector3i(1, 1, 8), WIRE)
	_place(Vector3i(2, 1, 8), SOLID)
	_place(Vector3i(3, 1, 8), LAMP)
	_place(Vector3i(2, 1, 9), WIRE)
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 8))
	assert_eq(_wire_power(Vector3i(1, 1, 8)), MAX_POWER, "前置：输入粉 15 弱充能实心块")
	assert_gt(RedstoneEngine.weak_power_at(Vector3i(2, 1, 8)), 0, "实心块处于弱充能态")
	assert_true(RedstoneEngine.update_lamp(Vector3i(3, 1, 8)), "弱充能实心块激活对侧红石灯")
	assert_true(bool(Mc.world.get_block_data(Vector3i(3, 1, 8)).get("lit", false)), "红石灯 lit 写回")
	var side_changes := RedstoneEngine.propagate_wire(Vector3i(2, 1, 9))
	assert_eq(_wire_power(Vector3i(2, 1, 9)), 0, "弱充能实心块不驱动对侧红石粉")
	assert_true(side_changes.is_empty(), "对侧粉零变化")

func test_powered_sources_strong_output() -> void:
	_set_rules(_rules_table())
	_put_columns()
	_place(Vector3i(0, 1, 0), LEVER, {&"powered": true})
	_place(Vector3i(2, 1, 0), BUTTON)
	_place(Vector3i(4, 1, 0), PLATE, {&"powered": true})
	_place(Vector3i(6, 1, 0), RBLOCK)
	_place(Vector3i(8, 1, 0), OBSERVER, {&"facing": "east"})
	_set_data(Vector3i(8, 1, 0), "powered", true)
	var east := Vector3i(1, 0, 0)
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(0, 1, 0), east), MAX_POWER, "开启拉杆输出 15")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(0, 1, 0), Vector3i(0, 0, 1)), MAX_POWER, "拉杆任意方向输出")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(2, 1, 0), east), 0, "未按按钮输出 0")
	_place(Vector3i(2, 1, 0), BUTTON, {&"powered": true})
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(2, 1, 0), east), MAX_POWER, "按下按钮输出 15")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(4, 1, 0), east), MAX_POWER, "压板输出 15")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(6, 1, 0), east), MAX_POWER, "红石块输出 15")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(8, 1, 0), east), MAX_POWER, "侦测器沿 facing 输出 15")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(8, 1, 0), Vector3i(-1, 0, 0)), 0, "侦测器背向 0")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(8, 1, 0), Vector3i(0, 0, -1)), 0, "侦测器侧向 0")

func test_torch_inverts_attachment_power() -> void:
	_set_rules(_rules_table())
	_put_columns()
	_place(Vector3i(0, 2, 10), TORCH)
	_place(Vector3i(0, 1, 10), SOLID)
	_place(Vector3i(1, 1, 10), WIRE)
	_place(Vector3i(2, 1, 10), RBLOCK)
	assert_false(RedstoneEngine.evaluate_torch(Vector3i(0, 2, 10)), "附着块未充能时已亮不翻转")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(0, 2, 10), Vector3i(1, 0, 0)), MAX_POWER, "亮火把输出 15")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(0, 2, 10), Vector3i(0, 0, -1)), MAX_POWER, "亮火把任意方向输出 15")
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 10))
	assert_eq(_wire_power(Vector3i(1, 1, 10)), MAX_POWER, "前置：粉 15 弱充能附着块")
	assert_gt(RedstoneEngine.weak_power_at(Vector3i(0, 1, 10)), 0, "附着块受充能")
	assert_true(RedstoneEngine.evaluate_torch(Vector3i(0, 2, 10)), "附着块充能 → 火把翻转熄灭")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(0, 2, 10), Vector3i(1, 0, 0)), 0, "熄灭火把输出 0")
	assert_false(bool(Mc.world.get_block_data(Vector3i(0, 2, 10)).get("lit", true)), "lit 写回 false")
	assert_true(Mc.world.edit(Vector3i(2, 1, 10), McBlockState.new(), &"player_break"), "前置：拆红石块")
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 10))
	assert_eq(_wire_power(Vector3i(1, 1, 10)), 0, "前置：粉归零")
	assert_true(RedstoneEngine.evaluate_torch(Vector3i(0, 2, 10)), "附着块失能 → 火把翻回点亮")
	assert_eq(RedstoneEngine.strong_power_from(Vector3i(0, 2, 10), Vector3i(1, 0, 0)), MAX_POWER, "火把重新输出 15")

func test_repeater_delay_amplify_and_lock() -> void:
	_set_rules(_rules_table())
	_put_columns()
	var rpos := Vector3i(10, 1, 10)
	var in_pos := Vector3i(9, 1, 10)
	_place(rpos, REPEATER, {&"facing": "east"})
	_place(in_pos, WIRE)
	_set_data(in_pos, "power", 3)
	var res := RedstoneEngine.evaluate_repeater(rpos)
	assert_eq(bool(res.get("powered")), true, "输入 3 → 充能")
	assert_eq(bool(res.get("locked")), false, "无侧向锁")
	assert_eq(int(res.get("delay_ticks")), 2, "delay 1 × 单位 2 = 2 刻")
	assert_eq(RedstoneEngine.strong_power_from(rpos, Vector3i(1, 0, 0)), MAX_POWER, "衰减输入重放大回 15")
	assert_eq(RedstoneEngine.strong_power_from(rpos, Vector3i(-1, 0, 0)), 0, "背向无输出")
	for n in range(1, 5):
		assert_true(Mc.world.edit(rpos, Mc.blocks.state(REPEATER, {&"facing": "east", &"delay": n}), &"pack"),
			"档位 %d 落位" % n)
		res = RedstoneEngine.evaluate_repeater(rpos)
		assert_eq(int(res.get("delay_ticks")), n * 2, "delay %d → %d 刻" % [n, n * 2])
	_set_data(in_pos, "power", 0)
	res = RedstoneEngine.evaluate_repeater(rpos)
	assert_eq(bool(res.get("powered")), false, "输入归零 → 熄灭")
	assert_eq(RedstoneEngine.strong_power_from(rpos, Vector3i(1, 0, 0)), 0, "熄灭无输出")
	var r2 := Vector3i(20, 1, 10)
	var in2 := Vector3i(19, 1, 10)
	var lock_repeater := Vector3i(20, 1, 11)
	var lock_comparator := Vector3i(20, 1, 9)
	_place(r2, REPEATER, {&"facing": "east"})
	_place(in2, WIRE)
	_place(lock_repeater, REPEATER)
	_place(lock_comparator, COMPARATOR, {&"facing": "south"})
	_set_data(in2, "power", 3)
	res = RedstoneEngine.evaluate_repeater(r2)
	assert_eq(bool(res.get("locked")), false, "前置：侧向未锁")
	assert_eq(bool(res.get("powered")), true, "前置：输入 3 充能")
	_set_data(lock_repeater, "powered", true)
	_set_data(lock_comparator, "output_power", 5)
	res = RedstoneEngine.evaluate_repeater(r2)
	assert_eq(bool(res.get("locked")), true, "侧面充能中继器指向本格 → 锁存")
	assert_eq(bool(res.get("powered")), true, "锁存保持旧输出")
	_set_data(in2, "power", 0)
	res = RedstoneEngine.evaluate_repeater(r2)
	assert_eq(bool(res.get("locked")), true, "锁存中输入变化仍锁")
	assert_eq(bool(res.get("powered")), true, "锁存输出不随输入变化")
	assert_eq(RedstoneEngine.strong_power_from(r2, Vector3i(1, 0, 0)), MAX_POWER, "锁存期仍输出 15")
	_set_data(lock_repeater, "powered", false)
	_set_data(lock_comparator, "output_power", 0)
	res = RedstoneEngine.evaluate_repeater(r2)
	assert_eq(bool(res.get("locked")), false, "侧向失能 → 解锁")
	assert_eq(bool(res.get("powered")), false, "解锁后随输入归零")

func test_comparator_compare_subtract_and_container_fill() -> void:
	_set_rules(_rules_table())
	_put_columns()
	var inv := McInventory.new(4)
	assert_eq(RedstoneEngine.comparator_container_signal(inv), 0, "空容器 0")
	inv.set_slot(0, _gem(64))
	inv.set_slot(1, _gem(64))
	assert_eq(RedstoneEngine.comparator_container_signal(inv), 8, "半满 floor(1+14×2/4)=8")
	inv.set_slot(2, _gem(64))
	inv.set_slot(3, _gem(64))
	assert_eq(RedstoneEngine.comparator_container_signal(inv), MAX_POWER, "全满 15")
	var chest_pos := Vector3i(30, 1, 10)
	var cpos := Vector3i(31, 1, 10)
	_place(chest_pos, CHEST)
	_place(cpos, COMPARATOR, {&"facing": "east"})
	var chest_inv := Mc.world.get_container(chest_pos)
	assert_ne(chest_inv, null, "前置：容器就绪")
	assert_eq(RedstoneEngine.evaluate_comparator(cpos), 0, "空箱测满 0")
	chest_inv.set_slot(0, _gem(64))
	chest_inv.set_slot(1, _gem(64))
	assert_eq(RedstoneEngine.evaluate_comparator(cpos), 8, "半满箱 → 8")
	chest_inv.set_slot(2, _gem(64))
	chest_inv.set_slot(3, _gem(64))
	assert_eq(RedstoneEngine.evaluate_comparator(cpos), MAX_POWER, "全满箱 → 15")
	assert_eq(int(Mc.world.get_block_data(cpos).get("output_power", -1)), MAX_POWER, "output_power 写回")
	var p2 := Vector3i(40, 1, 10)
	var rear := Vector3i(39, 1, 10)
	var side_a := Vector3i(40, 1, 11)
	var side_b := Vector3i(40, 1, 9)
	_place(p2, COMPARATOR, {&"facing": "east"})
	_place(rear, WIRE)
	_place(side_a, WIRE)
	_place(side_b, WIRE)
	_set_data(rear, "power", 10)
	_set_data(side_a, "power", 12)
	_set_data(side_b, "power", 5)
	assert_eq(RedstoneEngine.evaluate_comparator(p2), 0, "比较模式 rear 10 < side 12 → 0")
	_set_data(rear, "power", 12)
	_set_data(side_a, "power", 5)
	_set_data(side_b, "power", 0)
	assert_eq(RedstoneEngine.evaluate_comparator(p2), 12, "比较模式 rear 12 ≥ side 5 → 12")
	_set_data(p2, "mode", "subtract")
	assert_eq(RedstoneEngine.evaluate_comparator(p2), 7, "作差模式 12 − 5 = 7")

func test_observer_pulse_and_zero_pack_silence() -> void:
	_set_rules(_rules_table())
	_put_columns()
	var opos := Vector3i(50, 1, 10)
	_place(opos, OBSERVER, {&"facing": "east"})
	var res := RedstoneEngine.trigger_observer(opos)
	assert_eq(bool(res.get("powered")), true, "侦测器输出脉冲")
	assert_eq(int(res.get("pulse_ticks")), 1, "脉冲 1 刻")
	assert_eq(int(Mc.world.get_block_data(opos).get("pulse_ticks", -1)), 1, "脉冲写入 block_data")
	assert_eq(RedstoneEngine.strong_power_from(opos, Vector3i(1, 0, 0)), MAX_POWER, "沿 facing 输出 15")
	assert_eq(RedstoneEngine.strong_power_from(opos, Vector3i(-1, 0, 0)), 0, "背向无输出")
	assert_eq(RedstoneEngine.strong_power_from(opos, Vector3i(0, 0, 1)), 0, "侧向无输出")
	assert_eq(RedstoneEngine.strong_power_from(opos, Vector3i(0, 1, 0)), 0, "上方无输出")
	var quiet := RedstoneEngine.trigger_observer(Vector3i(51, 1, 10))
	assert_eq(bool(quiet.get("powered")), false, "非侦测器静默")
	assert_eq(int(quiet.get("pulse_ticks")), 0, "非侦测器 0 刻")
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)
	var silent_inv := McInventory.new(4)
	silent_inv.set_slot(0, _gem(5))
	assert_eq(RedstoneEngine.strong_power_from(Vector3i.ZERO, Vector3i(1, 0, 0)), 0, "零包 strong_power_from 0")
	assert_eq(RedstoneEngine.weak_power_at(Vector3i.ZERO), 0, "零包 weak_power_at 0")
	assert_false(RedstoneEngine.is_powered(Vector3i.ZERO), "零包 is_powered false")
	assert_true(RedstoneEngine.propagate_wire(Vector3i.ZERO).is_empty(), "零包 propagate_wire 空表")
	assert_false(RedstoneEngine.evaluate_torch(Vector3i.ZERO), "零包 evaluate_torch false")
	var silent_repeater := RedstoneEngine.evaluate_repeater(Vector3i.ZERO)
	assert_eq(bool(silent_repeater.get("powered")), false, "零包中继器不充能")
	assert_eq(bool(silent_repeater.get("locked")), false, "零包中继器不锁")
	assert_eq(int(silent_repeater.get("delay_ticks")), 0, "零包延时 0")
	assert_eq(RedstoneEngine.comparator_container_signal(silent_inv), 0, "零包容器测满 0")
	assert_eq(RedstoneEngine.evaluate_comparator(Vector3i.ZERO), 0, "零包比较器 0")
	var silent_observer := RedstoneEngine.trigger_observer(Vector3i.ZERO)
	assert_eq(bool(silent_observer.get("powered")), false, "零包侦测器静默")
	assert_eq(int(silent_observer.get("pulse_ticks")), 0, "零包脉冲 0")
	assert_false(RedstoneEngine.update_lamp(Vector3i.ZERO), "零包红石灯静默")

func test_shaped_wire_takes_cross_line_corner_and_slope_shapes() -> void:
	_set_rules(_shape_rules())
	_put_columns()
	_place(Vector3i(0, 1, 0), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(0, 1, 0)), _sides("side", "side", "side", "side"), "孤立的一根线成十字")
	_place(Vector3i(0, 1, 4), SHAPEWIRE, {&"north": "none", &"south": "none", &"east": "none", &"west": "none"})
	assert_eq(RedstoneEngine.wire_shape(Vector3i(0, 1, 4)), _sides("none", "none", "none", "none"), "右键成的点在没有邻居时保持")
	for x in range(2, 4):
		_place(Vector3i(x, 1, 0), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(2, 1, 0)), _sides("none", "none", "side", "side"), "两根相邻的线连成直线")
	_place(Vector3i(5, 1, 0), LEVER)
	_place(Vector3i(6, 1, 0), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(6, 1, 0)), _sides("none", "none", "side", "side"),
		"只有一个相邻元件时连成指向它并指向反方向的直线")
	_place(Vector3i(8, 1, 0), SHAPEWIRE)
	_place(Vector3i(9, 1, 0), SHAPEWIRE)
	_place(Vector3i(9, 1, 1), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(9, 1, 0)), _sides("none", "side", "side", "none"), "拐角：西、南两臂")
	_place(Vector3i(10, 1, 0), LAMP)
	_place(Vector3i(11, 1, 0), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(11, 1, 0)), _sides("side", "side", "side", "side"), "红石灯是机关：线不连向它")
	_place(Vector3i(14, 1, 0), REPEATER, {&"facing": "east"})
	_place(Vector3i(15, 1, 0), SHAPEWIRE)
	_place(Vector3i(14, 1, 1), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(15, 1, 0)), _sides("none", "none", "side", "side"), "中继器沿轴连：正面")
	_place(Vector3i(14, 1, 0), REPEATER, {&"facing": "west"})
	_place(Vector3i(13, 1, 0), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(13, 1, 0)), _sides("none", "none", "side", "side"), "中继器沿轴连：背面")
	assert_eq(RedstoneEngine.wire_shape(Vector3i(14, 1, 1)), _sides("side", "side", "side", "side"), "中继器侧面不连")
	_place(Vector3i(18, 1, 0), OBSERVER, {&"facing": "east"})
	_place(Vector3i(19, 1, 0), SHAPEWIRE)
	_place(Vector3i(18, 1, 1), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(19, 1, 0)), _sides("none", "none", "side", "side"), "侦测器只连输出面")
	assert_eq(RedstoneEngine.wire_shape(Vector3i(18, 1, 1)), _sides("side", "side", "side", "side"), "侦测器的侧面不连")
	_place(Vector3i(22, 1, 0), SOLID)
	_place(Vector3i(22, 2, 0), SHAPEWIRE)
	_place(Vector3i(21, 1, 0), SHAPEWIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(21, 1, 0)), _sides("none", "none", "side", "up"), "低处线向高处爬")
	assert_eq(RedstoneEngine.wire_shape(Vector3i(22, 2, 0)), _sides("none", "none", "side", "side"), "高处线指向低处，并连成直线")
	_place(Vector3i(21, 2, 0), SOLID)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(21, 1, 0)), _sides("side", "side", "side", "side"), "低处线上方有导体：连接被切断，退回十字")
	assert_eq(RedstoneEngine.wire_shape(Vector3i(22, 2, 0)), _sides("side", "side", "side", "side"), "高处线那一头也被切断")
	_place(Vector3i(21, 2, 0), GLASS)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(21, 1, 0)), _sides("none", "none", "side", "up"), "非导体不切断")
	assert_eq(RedstoneEngine.wire_shape(Vector3i(22, 2, 0)), _sides("none", "none", "side", "side"), "非导体不切断（高处）")
	assert_eq(RedstoneEngine.wire_shape(Vector3i(22, 1, 0)), {}, "不是线的格子返回空表")

func test_shaped_wire_network_follows_connections_only() -> void:
	_set_rules(_shape_rules())
	_put_columns()
	_place(Vector3i(0, 1, 5), RBLOCK)
	for x in range(1, 4):
		_place(Vector3i(x, 1, 5), SHAPEWIRE)
	_place(Vector3i(4, 1, 5), SOLID)
	_place(Vector3i(4, 2, 5), SHAPEWIRE)
	_place(Vector3i(3, 2, 5), SOLID)
	for p: Vector3i in [Vector3i(1, 1, 5), Vector3i(2, 1, 5), Vector3i(3, 1, 5), Vector3i(4, 2, 5)]:
		RedstoneEngine.reshape_wire(p)
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 5))
	assert_eq(_wire_power(Vector3i(1, 1, 5)), 15, "第 1 格 15")
	assert_eq(_wire_power(Vector3i(3, 1, 5)), 13, "第 3 格 13")
	assert_eq(_wire_power(Vector3i(4, 2, 5)), 0, "被导体切断的高处线不带电")
	assert_true(Mc.world.edit(Vector3i(3, 2, 5), McBlockState.new(), &"pack"), "拆掉导体")
	RedstoneEngine.reshape_wire(Vector3i(3, 1, 5))
	RedstoneEngine.reshape_wire(Vector3i(4, 2, 5))
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 5))
	assert_eq(_wire_power(Vector3i(4, 2, 5)), 12, "接通后沿斜坡传到 12")
	_place(Vector3i(0, 1, 8), RBLOCK)
	for x in range(1, 4):
		_place(Vector3i(x, 1, 8), SHAPEWIRE)
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 8))
	assert_eq(_wire_power(Vector3i(3, 1, 8)), 13, "前置：三格线导通")
	_place(Vector3i(2, 1, 8), SHAPEWIRE, {&"north": "none", &"south": "none", &"east": "none", &"west": "none"})
	RedstoneEngine.propagate_wire(Vector3i(2, 1, 8))
	RedstoneEngine.propagate_wire(Vector3i(3, 1, 8))
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 8))
	assert_eq(_wire_power(Vector3i(1, 1, 8)), 15, "点旁边的线照常带电")
	assert_eq(_wire_power(Vector3i(2, 1, 8)), 0, "点不接收、不转发")
	assert_eq(_wire_power(Vector3i(3, 1, 8)), 0, "点的另一侧断开")
	_place(Vector3i(0, 1, 10), RBLOCK)
	for x in range(1, 4):
		_place(Vector3i(x, 1, 10), SHAPEWIRE)
	_place(Vector3i(2, 2, 10), SOLID)
	_place(Vector3i(2, 1, 9), SOLID)
	_place(Vector3i(2, 2, 9), SHAPEWIRE)
	_place(Vector3i(2, 3, 10), SHAPEWIRE)
	_place(Vector3i(2, 1, 11), SOLID)
	_place(Vector3i(2, 2, 11), SHAPEWIRE)
	_place(Vector3i(2, 2, 8), RBLOCK)
	var b_cells: Array[Vector3i] = [Vector3i(2, 2, 9), Vector3i(2, 3, 10), Vector3i(2, 2, 11)]
	for p: Vector3i in [Vector3i(1, 1, 10), Vector3i(2, 1, 10), Vector3i(3, 1, 10)] + b_cells:
		RedstoneEngine.reshape_wire(p)
	RedstoneEngine.propagate_wire(Vector3i(1, 1, 10))
	RedstoneEngine.propagate_wire(Vector3i(2, 2, 9))
	assert_eq(_wire_power(Vector3i(3, 1, 10)), 13, "下面的东西向线导通")
	assert_eq(_wire_power(Vector3i(2, 2, 9)), 15, "跨在上面的线：低处 15")
	assert_eq(_wire_power(Vector3i(2, 3, 10)), 14, "爬过石块 14")
	assert_eq(_wire_power(Vector3i(2, 2, 11)), 13, "回到低处 13")

func test_shaped_wire_feeds_only_blocks_below_or_pointed_at() -> void:
	_set_rules(_shape_rules())
	_put_columns()
	for x in range(2, 5):
		_place(Vector3i(x, 1, 2), SHAPEWIRE)
	_set_data(Vector3i(3, 1, 2), "power", 15)
	_set_data(Vector3i(4, 1, 2), "power", 15)
	for x in range(2, 5):
		RedstoneEngine.reshape_wire(Vector3i(x, 1, 2))
	_place(Vector3i(3, 1, 1), LAMP)
	_place(Vector3i(5, 1, 2), LAMP)
	_place(Vector3i(8, 1, 3), LAMP)
	_place(Vector3i(8, 2, 3), SHAPEWIRE)
	_place(Vector3i(12, 2, 3), LAMP)
	_place(Vector3i(12, 1, 3), SHAPEWIRE)
	_set_data(Vector3i(8, 2, 3), "power", 15)
	_set_data(Vector3i(12, 1, 3), "power", 15)
	assert_false(RedstoneEngine.update_lamp(Vector3i(3, 1, 1)), "线从旁边经过、没有指向它：不亮")
	assert_true(RedstoneEngine.update_lamp(Vector3i(5, 1, 2)), "线的端点指向它：亮")
	assert_true(RedstoneEngine.update_lamp(Vector3i(8, 1, 3)), "盖在机关上面的线给下面的机关供电")
	assert_false(RedstoneEngine.update_lamp(Vector3i(12, 2, 3)), "机关下面的线不给它供电")
	assert_true(RedstoneEngine.wire_points_to(Vector3i(4, 1, 2), Vector3i(5, 1, 2)), "静态查询：端点线指向东边的格")
	assert_false(RedstoneEngine.wire_points_to(Vector3i(3, 1, 2), Vector3i(3, 1, 1)), "静态查询：不指向北边")
	assert_true(RedstoneEngine.wire_points_to(Vector3i(8, 2, 3), Vector3i(8, 1, 3)), "静态查询：任何形状都指向脚下")
	_place(Vector3i(16, 1, 3), REPEATER, {&"facing": "east"})
	_place(Vector3i(15, 1, 3), SHAPEWIRE)
	_set_data(Vector3i(15, 1, 3), "power", 15)
	RedstoneEngine.reshape_wire(Vector3i(15, 1, 3))
	var res := RedstoneEngine.repeater_target(Vector3i(16, 1, 3))
	assert_true(bool(res["powered"]), "指向中继器背面的线给它输入")
	_set_data(Vector3i(15, 1, 3), "power", 0)
	_place(Vector3i(16, 1, 2), SHAPEWIRE)
	_set_data(Vector3i(16, 1, 2), "power", 15)
	RedstoneEngine.reshape_wire(Vector3i(16, 1, 2))
	res = RedstoneEngine.repeater_target(Vector3i(16, 1, 3))
	assert_false(bool(res["powered"]), "中继器侧面的线不给它输入")

func test_quasi_connectivity_reads_the_cell_above_and_follows_rule_table() -> void:
	_set_rules(_shape_rules())
	_put_columns()
	_place(Vector3i(0, 3, 0), LEVER, {&"powered": true})
	assert_false(RedstoneEngine.is_powered(Vector3i(0, 1, 0)), "两格之外：活塞格本身不带电")
	assert_true(RedstoneEngine.is_powered(Vector3i(0, 2, 0)), "上方那一格会被激活")
	assert_true(RedstoneEngine.qc_powered(Vector3i(0, 1, 0), &"piston"), "角色在 redstone_qc 里 → 准连通性成立")
	assert_false(RedstoneEngine.qc_powered(Vector3i(0, 1, 0), &"hopper"), "不在表里的角色没有准连通性")
	_set_rules(_shape_rules({&"redstone_qc": []}))
	assert_false(RedstoneEngine.qc_powered(Vector3i(0, 1, 0), &"piston"), "表为空 → 关闭")

func test_comparator_container_signal_matches_wiki_example() -> void:
	_set_rules(_rules_table())
	var inv := McInventory.new(9)
	for i in range(4):
		inv.set_slot(i, _gem(64))
	inv.set_slot(4, _gem(44))
	assert_eq(RedstoneEngine.comparator_container_signal(inv), 8, "9 格容器 300 件 → 8")

func test_wire_without_direction_properties_keeps_legacy_semantics() -> void:
	_set_rules(_rules_table())
	_put_columns()
	_place(Vector3i(0, 1, 0), WIRE)
	assert_eq(RedstoneEngine.wire_shape(Vector3i(0, 1, 0)), {}, "没有四向属性的线没有形状")
	assert_true(RedstoneEngine.wire_points_to(Vector3i(0, 1, 0), Vector3i(1, 1, 0)), "四向都算指向")
	assert_false(RedstoneEngine.reshape_wire(Vector3i(0, 1, 0)), "重算不改状态")

func test_wire_shape_and_quasi_connectivity_zero_pack_silence() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)
	Mc.blocks._rollback(PACK)
	assert_eq(RedstoneEngine.wire_shape(Vector3i.ZERO), {}, "零包 wire_shape 空表")
	assert_false(RedstoneEngine.reshape_wire(Vector3i.ZERO), "零包 reshape_wire 静默")
	assert_false(RedstoneEngine.wire_points_to(Vector3i.ZERO, Vector3i(1, 0, 0)), "零包 wire_points_to false")
	assert_false(RedstoneEngine.qc_powered(Vector3i.ZERO, &"piston"), "零包没有准连通性")
	assert_true(RedstoneEngine.propagate_wire(Vector3i.ZERO).is_empty(), "零包 propagate_wire 空表")
	assert_false(_Runtime.touch_lit(Vector3i.ZERO, Mc.world.get_block(Vector3i.ZERO)), "零包 touch_lit 静默")
