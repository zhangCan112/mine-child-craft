extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const VANILLA := "res://packs/vanilla"
const SEED: int = 20261221
const SLOT: int = 26
const RADIUS: int = 2
const ACTION_TPS: int = 240
const REAL_TPS: int = 60
const SLOW_STEPS: int = 8
const RELOAD_TPS: int = 1
const GROW_TICKS: int = 9000
const PAD: int = 6

const STONE := &"minecraft:stone"
const DIRT := &"minecraft:dirt"
const LEVER := &"minecraft:lever"
const BUTTON := &"minecraft:stone_button"
const PLATE := &"minecraft:stone_pressure_plate"
const IRON_DOOR := &"minecraft:iron_door"
const LAMP := &"minecraft:redstone_lamp"
const PISTON := &"minecraft:piston"
const STICKY := &"minecraft:sticky_piston"
const HEAD := &"minecraft:piston_head"
const REPEATER := &"minecraft:repeater"
const COMPARATOR := &"minecraft:comparator"
const OBSERVER := &"minecraft:observer"
const HOPPER := &"minecraft:hopper"
const DISPENSER := &"minecraft:dispenser"
const CHEST := &"minecraft:chest"
const RAIL := &"minecraft:rail"
const POWERED_RAIL := &"minecraft:powered_rail"
const DETECTOR_RAIL := &"minecraft:detector_rail"
const NOTE := &"minecraft:note_block"
const TNT := &"minecraft:tnt"
const CART := &"minecraft:minecart"
const ARROW := &"minecraft:arrow"
const DUST := &"minecraft:redstone"
const SEEDS := &"minecraft:wheat_seeds"
const BONE_MEAL := &"minecraft:bone_meal"
const WHEAT := &"minecraft:wheat"
const FARMLAND := &"minecraft:farmland"
const WATER := &"minecraft:water"
const HOE := &"minecraft:wooden_hoe"
const BAMBOO := &"minecraft:bamboo"
const FAST_TPS: int = 1920
const FAST_STEPS: int = 64

const UP := Vector3i(0, 1, 0)
const DOWN := Vector3i(0, -1, 0)
const EAST := Vector3i(1, 0, 0)
const WEST := Vector3i(-1, 0, 0)
const SOUTH := Vector3i(0, 0, 1)
const NORTH := Vector3i(0, 0, -1)
const OPEN: StringName = &"open"
const POWERED: StringName = &"powered"
const EXTENDED: StringName = &"extended"
const FACING: StringName = &"facing"

var _p: McPlayer = null
var _ox := 0
var _oz := 0
var _h := 0
var _rate := ACTION_TPS
var _subs: Array[int] = []

func before_each() -> void:
	Engine.max_fps = 0
	_tps(ACTION_TPS)
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "载入 vanilla 包")

func after_each() -> void:
	for id: int in _subs:
		Mc.events.off(id)
	_subs.clear()
	if Mc.game != null and Mc.game.player != null and is_instance_valid(Mc.game.player):
		await Mc.game.end_world(false)
	Engine.physics_ticks_per_second = 60
	Engine.max_physics_steps_per_frame = SLOW_STEPS
	Mc.events.off_all(self)
	_WorldReset.reset_all(self, true)

func _tps(rate := -1) -> void:
	_rate = _rate if rate < 0 else rate
	Engine.physics_ticks_per_second = _rate
	Engine.max_physics_steps_per_frame = SLOW_STEPS

func _ticks(n: int) -> void:
	for i in range(n):
		await Mc.clock.tick
	await get_tree().process_frame

func _until(cond: Callable, max_ticks: int) -> bool:
	var deadline := Mc.clock.tick_count + max_ticks
	while not bool(cond.call()):
		if Mc.clock.tick_count >= deadline:
			return false
		await Mc.clock.tick
	return true

func _start(opts: Dictionary = {}) -> void:
	var want := {"view_radius": RADIUS, "ready_radius": RADIUS}
	if opts.is_empty():
		want["seed"] = SEED
		want["save_slot"] = SLOT
	else:
		want.merge(opts)
	var ok: bool = await Mc.game.start_world(want)
	assert_true(ok, "start_world %s" % str(want))
	_p = Mc.game.player
	assert_not_null(_p, "玩家已生成")

func _reload_world() -> void:
	Engine.physics_ticks_per_second = RELOAD_TPS
	assert_true(await Mc.save.save(SLOT), "运行中存档")
	assert_true(await Mc.game.end_world(false), "退出世界")
	await _start({"save_slot": SLOT})
	_tps(_rate)
	assert_eq(StringName(String(_p.get("_game_mode"))), &"survival", "读档后仍是生存模式")

func _cell(v: Vector3) -> Vector3i:
	return Vector3i(int(floor(v.x)), int(floor(v.y)), int(floor(v.z)))

func _top(x: int, z: int) -> int:
	var c := Vector2i(x >> 4, z >> 4)
	var col = Mc.world._column_at(c)
	if col == null:
		return -1
	return col.heightmap[(x & 15) + 16 * (z & 15)]

func _platform(x0: int, z0: int, w: int, d: int) -> void:
	_ox = x0
	_oz = z0
	var top := 63
	for x in range(x0 - 1, x0 + w + 1):
		for z in range(z0 - 1, z0 + d + 1):
			top = maxi(top, _top(x, z))
	_h = top + 2
	var stone := Mc.blocks.state(STONE)
	var air := McBlockState.new()
	var laid := 0
	for x in range(x0, x0 + w):
		for z in range(z0, z0 + d):
			if Mc.world.edit(Vector3i(x, _h - 1, z), stone, &"pack"):
				laid += 1
			for y in range(_h, _h + PAD):
				if not Mc.world.get_block(Vector3i(x, y, z)).is_air():
					Mc.world.edit(Vector3i(x, y, z), air, &"pack")
	assert_eq(laid, w * d, "平台 %d × %d 铺满（离地 %d 格，y = %d）" % [w, d, _h - top, _h - 1])
	await _ticks(3)

func _b(dx: int, dy: int, dz: int) -> Vector3i:
	return Vector3i(_ox + dx, _h + dy, _oz + dz)

func _fx(t: Vector3i) -> float:
	return float(t.x) + 0.5

func _flag(pos: Vector3i, key: StringName) -> bool:
	var v: Variant = Mc.world.get_block(pos).get_prop(key)
	return v is bool and bool(v)

func _id(pos: Vector3i) -> StringName:
	return Mc.world.get_block(pos).def_id

func _prop(pos: Vector3i, key: StringName) -> String:
	return str(Mc.world.get_block(pos).get_prop(key))

func _air(pos: Vector3i) -> bool:
	return Mc.world.get_block(pos).is_air()

func _hold(id: StringName, n := 1) -> McStack:
	var st := Mc.items.stack(id, n)
	_p.inventory.set_slot(_p.selected_slot, st)
	return st

func _stand(cell: Vector3i) -> void:
	_p.teleport(Vector3(cell.x + 0.5, cell.y, cell.z + 0.5))
	_p.rotation.y = 0.0
	_p._camera.rotation.x = 0.0
	_p._cam_pitch = 0.0
	_p.force_update_transform()
	_p._camera.force_update_transform()

func _yaw(dir: Vector3i) -> void:
	_p.rotation.y = atan2(-float(dir.x), -float(dir.z))
	_p._camera.rotation.x = 0.0
	_p._cam_pitch = 0.0
	_p.force_update_transform()
	_p._camera.force_update_transform()

func _hit(support: Vector3i, normal: Vector3i) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = support
	h.block = Mc.world.get_block(support)
	h.normal = Vector3(normal)
	h.position = Vector3(support) + Vector3(0.5, 0.5, 0.5) + Vector3(normal) * 0.5
	return h

func _free_stand(t: Vector3i) -> Vector3i:
	var level := _h
	for c: Vector3i in [Vector3i(t.x, level, t.z + 3), Vector3i(t.x, level, t.z - 3),
			Vector3i(t.x + 3, level, t.z), Vector3i(t.x - 3, level, t.z),
			Vector3i(t.x, level, t.z + 2), Vector3i(t.x, level, t.z - 2)]:
		if c == t or c + UP == t:
			continue
		if _air(c) and _air(c + UP) and not _air(c + DOWN):
			return c
	return Vector3i.MIN

func _build(t: Vector3i, item: StringName, normal: Vector3i = UP, look: Vector3i = NORTH) -> bool:
	var where := _free_stand(t)
	assert_ne(where, Vector3i.MIN, "%s @ %s 附近没有站位" % [item, str(t)])
	if where == Vector3i.MIN:
		return false
	var stack := _hold(item, 64)
	_stand(where)
	_yaw(look)
	var ok := bool(_p._try_place(_hit(t - normal, normal)))
	assert_true(ok, "玩家放下 %s @ %s（看 %s，点 %s 面）" % [item, str(t), str(look), str(normal)])
	assert_eq(_id(t), (Mc.items.get_def(item) as McItemDef).place_block, "%s 落位 %s" % [item, str(t)])
	assert_eq(_p.inventory.get_slot(_p.selected_slot).count, stack.count - 1, "生存放下扣 1 个 %s" % item)
	await _ticks(1)
	return ok

func _use_block(pos: Vector3i) -> bool:
	return bool(_p._try_use(_hit(pos, UP)))

func _timer_at(pos: Vector3i, kind: String) -> int:
	for t_v: Variant in Mc.world.get_block_data(pos).get("mc:tick", []):
		if t_v is Dictionary and String((t_v as Dictionary).get("kind", "")) == kind:
			return int((t_v as Dictionary).get("at", -1))
	return -1

func _hspeed(e: McEntity) -> float:
	return Vector2(e.velocity.x, e.velocity.z).length()

func _door_open(lower: Vector3i) -> bool:
	return _flag(lower, OPEN) and _flag(lower + UP, OPEN)

func _entities(id: StringName) -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == id:
			out.append(e)
	return out

func _container(pos: Vector3i) -> McInventory:
	return Mc.world.get_container(pos)

func _inv_count(pos: Vector3i) -> int:
	var inv := _container(pos)
	if inv == null:
		return -1
	var n := 0
	for i in range(inv.size):
		var st: McStack = inv.get_slot(i)
		if st != null and not st.is_empty():
			n += st.count
	return n

func _plays() -> Array:
	return Mc.audio._pool._recent_plays.filter(func(r: Dictionary) -> bool:
		return String(r.event).begins_with("note."))

func _fill(chest: Vector3i, stacks: int) -> void:
	var inv := _container(chest)
	assert_not_null(inv, "箱子 %s 有库存" % str(chest))
	if inv == null:
		return
	for i in range(inv.size):
		inv.set_slot(i, Mc.items.stack(STONE, 64) if i < stacks else McStack.new())

func test_survival_can_craft_every_redstone_part_used_by_the_devices() -> void:
	var craftable: Array[StringName] = [LEVER, BUTTON, PLATE, IRON_DOOR, LAMP, PISTON, STICKY,
		REPEATER, COMPARATOR, OBSERVER, HOPPER, DISPENSER, RAIL, POWERED_RAIL, DETECTOR_RAIL, NOTE,
		TNT, CART, DUST, &"minecraft:redstone_torch", &"minecraft:redstone_block", CHEST, ARROW,
		STONE]
	var results: Dictionary = {}
	for r in Mc.recipes._recipes:
		results[r.result_id] = true
	for id: StringName in craftable:
		assert_true(Mc.items.has(id), "物品 %s 已注册" % id)
		assert_true(results.has(id), "生存里能合成 %s" % id)
	assert_true(Mc.items.has(BAMBOO), "竹子物品已注册（丛林里采到的，没有配方）")
	for pair: Array in [[SEEDS, WHEAT], [DUST, &"minecraft:redstone_wire"], [BAMBOO, BAMBOO]]:
		assert_true(Mc.items.has(pair[0]), "物品 %s 已注册" % String(pair[0]))
		assert_eq((Mc.items.get_def(pair[0]) as McItemDef).place_block, pair[1],
			"%s 放出 %s" % [String(pair[0]), String(pair[1])])

func test_lever_button_and_plate_doors_with_lamps_survive_save_quit_and_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 10, sp.z - 4, 26, 12)
	assert_eq(StringName(String(_p.get("_game_mode"))), &"survival", "开局是生存模式")
	await _build(_b(0, 0, 0), STONE)
	var lever := _b(0, 1, 0)
	await _build(lever, LEVER)
	var d1 := _b(1, 0, 0)
	await _build(d1, IRON_DOOR, UP, NORTH)
	var l1 := _b(0, 0, 1)
	await _build(l1, LAMP)
	await _build(_b(5, 0, 0), STONE)
	var btn := _b(5, 0, -1)
	await _build(btn, BUTTON, NORTH)
	var d2 := _b(6, 0, 0)
	await _build(d2, IRON_DOOR, UP, NORTH)
	var l2 := _b(5, 0, 1)
	await _build(l2, LAMP)
	await _build(_b(10, 0, 0), STONE)
	var plate := _b(10, 1, 0)
	await _build(plate, PLATE)
	var d3 := _b(11, 0, 0)
	await _build(d3, IRON_DOOR, UP, NORTH)
	var l3 := _b(10, 0, 1)
	await _build(l3, LAMP)
	await _ticks(3)
	assert_eq(_prop(btn, FACING), "north", "贴墙按钮背着墙")
	assert_false(_door_open(d1) or _door_open(d2) or _door_open(d3), "三扇铁门开局都关着")
	assert_false(_flag(l1, &"lit") or _flag(l2, &"lit") or _flag(l3, &"lit"), "三盏灯开局都灭")
	assert_false(_use_block(d1), "铁门手动打不开")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "右键拉杆")
	await _ticks(3)
	assert_true(_door_open(d1), "拉杆通电 → 铁门开")
	assert_true(_flag(l1, &"lit"), "拉杆经石块点亮灯")
	assert_true(_use_block(lever), "拉杆断电")
	await _ticks(3)
	assert_false(_door_open(d1), "断电 → 铁门关")
	assert_false(_flag(l1, &"lit"), "灯灭")
	assert_true(_use_block(lever), "拉杆再通电（保持到存档）")
	await _ticks(3)
	assert_true(_door_open(d1) and _flag(l1, &"lit"), "存档前：拉杆门开、灯亮")
	await _stand(_free_stand(btn))
	assert_true(_use_block(btn), "右键石按钮")
	await _ticks(3)
	assert_true(_flag(btn, POWERED), "按钮按下中")
	assert_true(_door_open(d2) and _flag(l2, &"lit"), "按钮 → 铁门开、灯亮")
	await _stand(plate)
	assert_true(await _until(func() -> bool: return _p.is_on_floor(), 8), "站上压力板")
	await _ticks(3)
	assert_true(_flag(btn, POWERED), "存档前：按钮还按着")
	assert_true(_flag(plate, POWERED), "存档前：压力板被玩家按下")
	assert_true(_door_open(d3) and _flag(l3, &"lit"), "压力板 → 铁门开、灯亮")
	var due := _timer_at(btn, "button")
	var tick_saved := Mc.clock.tick_count
	assert_gt(due, tick_saved, "按钮的弹起计时在方块数据里（%d > %d）" % [due, tick_saved])
	await _reload_world()
	assert_eq(_timer_at(btn, "button"), due, "读档后到点刻原样恢复")
	var elapsed := Mc.clock.tick_count - tick_saved
	assert_lte(elapsed, 4, "存档、退出、读档期间世界只走了 %d 刻（时钟放慢到 %d Hz）" % [elapsed, RELOAD_TPS])
	assert_true(_door_open(d1), "读档后：拉杆门仍开")
	assert_true(_flag(l1, &"lit"), "读档后：拉杆的灯仍亮")
	assert_true(_door_open(d2), "读档后：按钮门仍开")
	assert_true(_flag(btn, POWERED), "读档后：按钮仍按着")
	assert_true(await _until(func() -> bool: return _flag(plate, POWERED), 10), "读档后玩家落回压力板，板重新按下")
	await _ticks(3)
	assert_true(_door_open(d3), "读档后：压力板门重新打开（玩家仍站在板上）")
	assert_true(await _until(func() -> bool: return not _flag(btn, POWERED), due - tick_saved + 4), "读档后按钮到点弹起")
	assert_gte(Mc.clock.tick_count, due - 1, "按钮在原定的那一刻弹起（原定 %d，实际 %d）" % [due, Mc.clock.tick_count])
	await _ticks(3)
	assert_false(_door_open(d2), "按钮弹起 → 门关")
	assert_false(_flag(l2, &"lit"), "灯灭")
	await _stand(Vector3i(d3.x, _h, d3.z + 3))
	await _ticks(3)
	assert_false(_flag(plate, POWERED), "走下压力板")
	assert_false(_door_open(d3), "压力板门关")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "读档后右键拉杆断电")
	await _ticks(3)
	assert_false(_door_open(d1), "读档后拉杆门关")
	assert_false(_flag(l1, &"lit"), "灯灭")

func test_piston_door_and_sticky_pull_survive_save_quit_and_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 8, sp.z - 4, 26, 16)
	await _build(_b(0, 0, 0), STONE)
	var lever_a := _b(0, 1, 0)
	await _build(lever_a, LEVER)
	await _build(_b(1, 0, 0), STONE)
	var p1 := _b(1, 1, 0)
	await _build(p1, PISTON, UP, WEST)
	await _build(_b(2, 0, 0), STONE)
	await _build(_b(2, 1, 0), STONE)
	await _build(_b(0, 0, 3), STONE)
	var lever_b := _b(0, 1, 3)
	await _build(lever_b, LEVER)
	await _build(_b(1, 0, 3), STONE)
	var p2 := _b(1, 1, 3)
	await _build(p2, STICKY, UP, WEST)
	await _build(_b(2, 0, 3), STONE)
	await _build(_b(2, 1, 3), STONE)
	for x in range(7, 12):
		await _build(_b(x, 0, 6), STONE)
	var obs := _b(8, 1, 6)
	await _build(obs, OBSERVER, UP, WEST)
	var p3 := _b(9, 1, 6)
	await _build(p3, STICKY, UP, WEST)
	await _build(_b(10, 1, 6), STONE)
	await _ticks(4)
	assert_eq(_prop(p1, FACING), "east", "玩家朝西看放下的活塞朝东（推离玩家那头）")
	assert_eq(_prop(obs, FACING), "east", "玩家朝西看放下的侦测器背对玩家看")
	assert_false(_flag(p1, EXTENDED) or _flag(p2, EXTENDED), "开局两只活塞都收着")
	await _stand(_free_stand(lever_a))
	assert_true(_use_block(lever_a), "拉杆 A 通电")
	await _ticks(3)
	assert_true(_flag(p1, EXTENDED), "普通活塞伸出")
	assert_eq(_id(p1 + EAST), HEAD, "活塞头在前方一格")
	assert_eq(_id(_b(3, 1, 0)), STONE, "门方块被推到前一格")
	await _stand(_free_stand(lever_b))
	assert_true(_use_block(lever_b), "拉杆 B 通电")
	await _ticks(3)
	assert_true(_flag(p2, EXTENDED), "粘性活塞伸出")
	assert_eq(_id(_b(3, 1, 3)), STONE, "粘性活塞也把方块推到前一格")
	await _reload_world()
	await _ticks(2)
	assert_true(_flag(p1, EXTENDED) and _flag(p2, EXTENDED), "读档后两只活塞仍伸出")
	assert_eq(_id(p1 + EAST), HEAD, "读档后活塞头仍在")
	assert_eq(_id(_b(3, 1, 0)), STONE, "读档后被推的方块留在前一格")
	assert_eq(_id(_b(3, 1, 3)), STONE, "读档后被粘性活塞推出去的方块也在")
	await _stand(_free_stand(lever_a))
	assert_true(_use_block(lever_a), "读档后拉杆 A 断电")
	await _ticks(3)
	assert_false(_flag(p1, EXTENDED), "普通活塞收回")
	assert_true(_air(p1 + EAST), "活塞头收走")
	assert_eq(_id(_b(3, 1, 0)), STONE, "普通活塞不回拉：门方块留在外面")
	assert_true(_air(_b(2, 1, 0)), "原位空了")
	await _stand(_free_stand(lever_b))
	assert_true(_use_block(lever_b), "拉杆 B 断电")
	await _ticks(3)
	assert_false(_flag(p2, EXTENDED), "粘性活塞收回")
	assert_eq(_id(_b(2, 1, 3)), STONE, "粘性活塞把方块拉回原位")
	assert_true(_air(_b(3, 1, 3)), "前一格空了")
	await _build(_b(7, 1, 6), STONE)
	await _ticks(8)
	assert_false(_flag(p3, EXTENDED), "侦测器 2 刻脉冲过后粘性活塞已收回")
	assert_eq(_id(_b(11, 1, 6)), STONE, "短脉冲下被推出去的方块没有被拉回（吐块）")
	assert_true(_air(_b(10, 1, 6)), "原位空了")

func test_repeater_chain_and_comparator_lock_survive_save_quit_and_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 8, sp.z - 4, 26, 16)
	var lever := _b(0, 0, 0)
	await _build(lever, LEVER)
	await _build(_b(1, 0, 0), DUST)
	var repeaters: Array[Vector3i] = []
	for x in range(2, 6):
		repeaters.append(_b(x, 0, 0))
		await _build(_b(x, 0, 0), REPEATER, UP, WEST)
	var lamp := _b(6, 0, 0)
	await _build(lamp, LAMP)
	var key := _b(0, 0, 5)
	await _build(key, CHEST)
	var pwd := _b(1, 0, 3)
	await _build(pwd, CHEST)
	var q := _b(1, 0, 4)
	await _build(q, COMPARATOR, UP, NORTH)
	var c := _b(1, 0, 5)
	await _build(c, COMPARATOR, UP, WEST)
	await _build(_b(2, 0, 5), DUST)
	var door := _b(3, 0, 5)
	await _build(door, IRON_DOOR, UP, NORTH)
	await _ticks(4)
	assert_eq(_prop(repeaters[0], FACING), "east", "玩家朝西看放下的中继器输出朝东")
	assert_false(_flag(lamp, &"lit"), "开局灯灭")
	_fill(pwd, 6)
	await _ticks(4)
	assert_eq(int(Mc.world.get_block_data(q).get("output_power", -1)), 4, "密码箱 6 组 → 4")
	_fill(key, 5)
	await _ticks(4)
	assert_eq(int(Mc.world.get_block_data(q).get("output_power", -1)), 4, "密码箱仍是 4")
	assert_eq(int(Mc.world.get_block_data(c).get("output_power", -1)), 0, "钥匙箱 5 组（后输入 3）< 密码 4：比较器输出 0")
	assert_false(_door_open(door), "锁着")
	_fill(key, 8)
	await _ticks(4)
	assert_eq(int(Mc.world.get_block_data(c).get("output_power", -1)), 5, "钥匙箱 8 组（后输入 5）≥ 密码 4：输出 5")
	assert_true(_door_open(door), "锁开")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "拉杆通电（链条走到一半时存档）")
	await _ticks(5)
	assert_true(_flag(repeaters[0], POWERED), "第 5 刻：第一只中继器已导通")
	assert_false(_flag(repeaters[1], POWERED), "第 5 刻：第二只中继器还没导通")
	assert_false(_flag(repeaters[2], POWERED), "第 5 刻：第三只中继器还没导通")
	assert_false(_flag(lamp, &"lit"), "存档前灯还没亮")
	await _reload_world()
	assert_true(_door_open(door), "读档后锁仍开着（比较器按存档里的箱子重新算出 5）")
	assert_eq(int(Mc.world.get_block_data(c).get("output_power", -1)), 5, "读档后比较器输出 5")
	var lit_at := -1
	for i in range(14):
		await _ticks(1)
		if lit_at < 0 and _flag(lamp, &"lit"):
			lit_at = i + 1
	assert_gt(lit_at, 0, "读档后链条走完，灯亮")
	assert_between(lit_at, 4, 14, "读档后剩下的三级各自延迟 2 刻左右才点亮（实测第 %d 刻）" % lit_at)
	for r: Vector3i in repeaters:
		assert_true(_flag(r, POWERED), "读档后四只中继器都导通 %s" % str(r))
	_fill(key, 5)
	await _ticks(4)
	assert_false(_door_open(door), "换错钥匙：锁重新锁上")
	_fill(key, 8)
	await _ticks(4)
	assert_true(_door_open(door), "换回正确的钥匙：锁开")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "拉杆断电")
	var off_at := -1
	for i in range(14):
		await _ticks(1)
		if off_at < 0 and not _flag(lamp, &"lit"):
			off_at = i + 1
	assert_between(off_at, 8, 16, "断电也要走完 4 级（实测第 %d 刻）" % off_at)
	assert_false(_flag(repeaters[3], POWERED), "链条全部熄灭")

func test_observer_bamboo_farm_feeds_hopper_and_chest_across_save_quit_and_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 8, sp.z - 6, 26, 14)
	var soil := _b(1, -1, 0)
	assert_true(Mc.world.edit(soil, Mc.blocks.state(DIRT), &"pack"), "竹子下面换成泥土")
	var hopper := _b(0, -1, 0)
	assert_true(Mc.world.edit(hopper, McBlockState.new(), &"pack"), "平台里挖出漏斗的格子")
	await _ticks(2)
	await _build(hopper, HOPPER, UP, EAST)
	var chest := _b(-1, -1, 0)
	assert_true(Mc.world.edit(chest, McBlockState.new(), &"pack"), "平台里挖出箱子的格子")
	await _ticks(2)
	await _build(chest, CHEST)
	var base := _b(1, 0, 0)
	await _build(base, BAMBOO)
	var mid := _b(1, 1, 0)
	var top := _b(1, 2, 0)
	for cell: Vector3i in [_b(1, 1, -1), _b(1, 1, -2), _b(2, 1, -2), _b(2, 1, -1), _b(2, 1, 0)]:
		await _build(cell, STONE)
	var obs := _b(1, 2, -1)
	await _build(obs, OBSERVER, UP, SOUTH)
	await _build(_b(1, 2, -2), DUST)
	await _build(_b(2, 2, -2), DUST)
	await _build(_b(2, 2, -1), DUST)
	var piston := _b(2, 2, 0)
	await _build(piston, PISTON, UP, EAST)
	await _ticks(6)
	assert_eq(_prop(obs, FACING), "north", "侦测器对着竹子将长出的第三节那一格")
	assert_eq(_prop(piston, FACING), "west", "活塞对着第三节那一格")
	assert_eq(_prop(hopper, FACING), "west", "漏斗朝着旁边的箱子")
	assert_eq(_id(base), BAMBOO, "竹子种在泥土上")
	await _stand(_free_stand(hopper))
	Engine.physics_ticks_per_second = FAST_TPS
	Engine.max_physics_steps_per_frame = FAST_STEPS
	var grew := await _until(func() -> bool: return _id(mid) == BAMBOO, GROW_TICKS)
	assert_true(grew, "随机刻：竹子长出第二节")
	var cut := await _until(func() -> bool: return _inv_count(chest) >= 1, GROW_TICKS)
	_tps()
	assert_true(cut, "第三节长出来 → 侦测器 → 活塞打断 → 掉落物落进漏斗 → 进箱子")
	await _ticks(10)
	assert_eq(_id(base), BAMBOO, "竹子根部留着")
	assert_eq(_id(mid), BAMBOO, "第二节留着（只打断第三节）")
	assert_ne(_id(top), BAMBOO, "第三节被打掉")
	assert_false(_flag(piston, EXTENDED), "脉冲过后活塞收回（没有因为看见自己的活塞头而反复伸收）")
	assert_eq(_container(chest).get_slot(0).item_id, BAMBOO, "箱子里是竹子")
	assert_eq(_inv_count(hopper), 0, "漏斗转空")
	var got := _inv_count(chest)
	await _reload_world()
	assert_eq(_id(base), BAMBOO, "读档后竹子根部还在")
	assert_eq(_id(mid), BAMBOO, "读档后第二节还在")
	assert_eq(_id(hopper), HOPPER, "读档后漏斗还在")
	assert_eq(_id(obs), OBSERVER, "读档后侦测器还在")
	assert_gte(_inv_count(chest), got, "读档后箱子里的竹子还在")
	await _stand(_free_stand(hopper))
	Engine.physics_ticks_per_second = FAST_TPS
	Engine.max_physics_steps_per_frame = FAST_STEPS
	var again := await _until(func() -> bool: return _inv_count(chest) > got, GROW_TICKS)
	_tps()
	assert_true(again, "读档后农场继续运转：再收一节进箱")
	await _ticks(10)
	assert_false(_flag(piston, EXTENDED), "读档后活塞也照常收回")

func test_dispenser_fires_once_per_rising_edge_and_not_again_after_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 8, sp.z - 4, 26, 20)
	await _build(_b(-1, 0, 0), STONE)
	var lever := _b(-1, 1, 0)
	await _build(lever, LEVER)
	await _build(_b(0, 0, 0), STONE)
	var disp := _b(0, 1, 0)
	await _build(disp, DISPENSER, UP, NORTH)
	var inv := _container(disp)
	assert_not_null(inv, "发射器有库存")
	if inv == null:
		return
	inv.set_slot(0, Mc.items.stack(ARROW, 3))
	await _ticks(3)
	assert_eq(_prop(disp, FACING), "south", "玩家朝北看放下的发射器朝南")
	assert_eq(_entities(ARROW).size(), 0, "开局场上没有箭")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "拉杆通电")
	assert_true(await _until(func() -> bool: return _entities(ARROW).size() >= 1, 8), "上升沿射出一支箭")
	var arrows := _entities(ARROW)
	assert_gt(_hspeed(arrows[0]), 1.0, "箭有速度（在飞）")
	await _ticks(6)
	var flying := _entities(ARROW).size()
	assert_eq(_flag(lever, POWERED), true, "存档前：拉杆保持通电")
	await _reload_world()
	await _ticks(10)
	assert_eq(_container(disp).get_slot(0).count, 2, "读档后带电的发射器没有误触发（库存没少）")
	assert_eq(_entities(ARROW).size(), 0, "读档后场上没有新射出的箭（存档前那支不随存档走）")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "拉杆断电")
	await _ticks(3)
	assert_eq(_container(disp).get_slot(0).count, 2, "断电不射")
	assert_true(_use_block(lever), "再来一个上升沿")
	assert_true(await _until(func() -> bool: return _entities(ARROW).size() >= 1, 8), "读档后新的上升沿再射一支")
	assert_eq(_container(disp).get_slot(0).count, 1, "库存 −1")

func test_minecart_station_detector_rail_powers_boost_rail_across_save_quit_and_reload() -> void:
	Engine.physics_ticks_per_second = REAL_TPS
	await _start()
	_tps(REAL_TPS)
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 6, sp.z - 4, 30, 14)
	await _build(_b(0, 0, 0), STONE)
	var station := _b(1, 0, 0)
	await _build(station, POWERED_RAIL)
	await _build(_b(2, 0, 0), RAIL)
	var detector := _b(3, 0, 0)
	await _build(detector, DETECTOR_RAIL)
	var boost := _b(4, 0, 0)
	await _build(boost, POWERED_RAIL)
	await _build(_b(5, 0, 0), POWERED_RAIL)
	var detector_e := _b(6, 0, 0)
	await _build(detector_e, DETECTOR_RAIL)
	await _build(_b(7, 0, 0), RAIL)
	var brake := _b(8, 0, 0)
	await _build(brake, POWERED_RAIL)
	await _build(_b(9, 0, 0), STONE)
	var lever_w := _b(1, 0, 1)
	await _build(lever_w, LEVER)
	var lever_e := _b(8, 0, 1)
	await _build(lever_e, LEVER)
	await _ticks(6)
	assert_eq(_prop(_b(2, 0, 0), &"shape"), "east_west", "一排铁轨连成东西向")
	await _hold(CART, 1)
	await _stand(_free_stand(station))
	assert_true(_use_block(station), "对着充能轨使用矿车")
	await _ticks(6)
	var carts := _entities(CART)
	assert_eq(carts.size(), 1, "矿车生成")
	if carts.is_empty():
		return
	var cart: McEntity = carts[0]
	assert_almost_eq(cart.global_position.x, _fx(station), 0.3, "矿车停在车站的充能轨上")
	assert_lt(_hspeed(cart), 0.01, "断电的充能轨把车刹住（到站）")
	assert_false(_flag(detector, POWERED), "车不在探测轨上：探测轨不带电")
	await _stand(_free_stand(lever_w))
	assert_true(_use_block(lever_w), "车站拉杆供电")
	await _ticks(2)
	assert_true(_flag(station, POWERED), "车站的充能轨点亮")
	var saw: Dictionary = {}
	var stopped := false
	for i in range(140):
		await _ticks(1)
		if _flag(detector, POWERED):
			saw["west_detector"] = true
			saw["west_boost"] = saw.get("west_boost", false) or _flag(boost, POWERED)
		if _flag(detector_e, POWERED):
			saw["east_detector"] = true
			saw["east_boost"] = saw.get("east_boost", false) or _flag(boost, POWERED)
			saw["east_light"] = [_flag(boost, POWERED), _flag(_b(5, 0, 0), POWERED)]
		if bool(saw.get("west_detector", false)) and not bool(saw.get("lever_off", false)):
			saw["lever_off"] = true
			await _stand(_free_stand(lever_w))
			_use_block(lever_w)
		if not bool(saw.get("east_detector", false)):
			continue
		if _hspeed(cart) < 0.01 and cart.global_position.x > float(_b(7, 0, 0).x):
			stopped = true
			break
	assert_true(bool(saw.get("west_detector", false)), "车驶过探测轨（%s）" % str(saw))
	assert_true(bool(saw.get("west_boost", false)), "探测轨带电时点亮加速段的充能轨")
	assert_true(bool(saw.get("east_detector", false)), "车驶过东头的探测轨")
	assert_eq(saw.get("east_light"), [true, true], "东头探测轨带电时两节充能轨都亮（%s）" % str(saw))
	assert_true(stopped, "车在东头断电的充能轨上停住（x=%.2f）" % cart.global_position.x)
	assert_gt(cart.global_position.x, float(_b(7, 0, 0).x), "车跑过了整条加速段")
	var x_saved := cart.global_position.x
	var held := _flag(detector_e, POWERED)
	await _reload_world()
	carts = _entities(CART)
	assert_eq(carts.size(), 1, "读档后矿车还在")
	if carts.is_empty():
		return
	cart = carts[0]
	assert_almost_eq(cart.global_position.x, x_saved, 0.05, "读档后矿车停在原处")
	assert_eq(_id(_b(2, 0, 0)), RAIL, "读档后铁轨还在")
	await _ticks(3)
	assert_false(_flag(lever_w, POWERED), "读档后车站拉杆仍是断电")
	assert_false(_flag(station, POWERED), "读档后车站的充能轨没有点亮")
	if held:
		assert_true(_flag(detector_e, POWERED), "读档时东头探测轨还在 20 刻保持期内")
		assert_true(await _until(func() -> bool: return not _flag(detector_e, POWERED), 25),
			"读档后保持期到点，探测轨断电")
		await _ticks(2)
		assert_false(_flag(boost, POWERED), "加速段的充能轨随之熄灭")
	else:
		assert_false(_flag(detector_e, POWERED), "读档后探测轨不带电")
	await _stand(_free_stand(lever_e))
	assert_true(_use_block(lever_e), "东头拉杆供电")
	assert_true(await _until(func() -> bool: return _hspeed(cart) > 0.05, 10), "读档后车站发车")
	var back := false
	for i in range(140):
		await _ticks(1)
		if i > 10 and _hspeed(cart) < 0.01 and cart.global_position.x < float(_b(3, 0, 0).x):
			back = true
			break
	assert_true(back, "车向西回到车站的充能轨（x=%.2f）" % cart.global_position.x)
	assert_lt(cart.global_position.x, float(_b(2, 0, 0).x), "停在车站的充能轨上")
	await _ticks(25)
	assert_false(_flag(detector_e, POWERED), "车走远后东头探测轨断电")
	assert_false(_flag(detector, POWERED), "车停稳后探测轨也断电")

func test_note_block_doorbell_rings_once_per_press_across_save_quit_and_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 6, sp.z - 4, 20, 12)
	await _build(_b(0, 0, 0), STONE)
	var note := _b(0, 1, 0)
	await _build(note, NOTE)
	await _build(_b(1, 0, 0), STONE)
	await _build(_b(1, 1, 0), STONE)
	var btn := _b(1, 1, 1)
	await _build(btn, BUTTON, SOUTH)
	await _ticks(4)
	assert_eq(_prop(btn, FACING), "south", "门铃按钮背对着墙")
	Mc.audio._pool._recent_plays.clear()
	assert_eq(_plays().size(), 0, "开局不发声")
	await _stand(_free_stand(btn))
	assert_true(_use_block(btn), "按门铃")
	await _ticks(3)
	assert_eq(_plays().size(), 1, "上升沿响一次 %s" % str(_plays()))
	if _plays().size() == 1:
		assert_eq(String(_plays()[0].event), "note.basedrum", "下方是石头 → 低音鼓")
	assert_true(_flag(note, POWERED), "音符盒 powered 随充能")
	await _ticks(5)
	assert_eq(_plays().size(), 1, "持续带电不重复响")
	assert_true(_flag(btn, POWERED), "存档前：按钮按下中（第 8 刻）")
	await _reload_world()
	await _ticks(4)
	assert_eq(_plays().size(), 1, "读档后带电的音符盒没有再响一次 %s" % str(_plays()))
	assert_true(_flag(note, POWERED), "读档后音符盒仍带电")
	assert_true(await _until(func() -> bool: return not _flag(btn, POWERED), 25), "读档后按钮按时弹起")
	await _ticks(3)
	assert_eq(_plays().size(), 1, "按钮弹起的过程也不响")
	assert_false(_flag(note, POWERED), "音符盒断电")
	await _stand(_free_stand(btn))
	assert_true(_use_block(btn), "读档后再按一次门铃")
	await _ticks(3)
	assert_eq(_plays().size(), 2, "再响一次")

func test_tnt_fuse_keeps_counting_after_save_quit_and_reload() -> void:
	await _start()
	var sp := _cell(Mc.world.spawn_point)
	_platform(sp.x - 6, sp.z - 4, 20, 28)
	var tnt := _b(0, 0, 0)
	await _build(tnt, TNT)
	var lever := _b(0, 0, 1)
	await _build(lever, LEVER)
	await _build(_b(9, 0, 0), STONE)
	var blasts: Array = []
	_subs.append(Mc.events.on(&"explosion", func(center: Vector3, power: float) -> void:
		blasts.append([center, power])))
	await _ticks(2)
	assert_eq(_entities(TNT).size(), 0, "开局没有点燃的 TNT")
	await _stand(_free_stand(lever))
	assert_true(_use_block(lever), "拉杆引爆")
	assert_true(await _until(func() -> bool: return _entities(TNT).size() >= 1, 6), "TNT 方块变成带引信的实体")
	assert_true(_air(tnt), "TNT 方块没了")
	var fuse_at_save := -1
	for i in range(80):
		var ents := _entities(TNT)
		if ents.is_empty():
			break
		var lit: McEntity = ents[0]
		fuse_at_save = int(lit.data.get("fuse", -1))
		if fuse_at_save <= 50:
			break
		await _ticks(1)
	assert_between(fuse_at_save, 49, 50, "引信走到 50 刻时存档（实测 %d）" % fuse_at_save)
	await _stand(_b(0, 0, 24))
	await _reload_world()
	var ents := _entities(TNT)
	assert_eq(ents.size(), 1, "读档后点燃的 TNT 还在")
	if ents.is_empty():
		return
	var lit: McEntity = ents[0]
	var fuse_loaded := int(lit.data.get("fuse", -1))
	assert_true(fuse_loaded > 0 and fuse_loaded <= fuse_at_save, "读档后引信接着走（存 %d → 读 %d）" % [fuse_at_save, fuse_loaded])
	assert_eq(blasts.size(), 0, "读档后还没炸")
	var boom := await _until(func() -> bool: return blasts.size() >= 1, fuse_loaded + 12)
	assert_true(boom, "读档后引信走完爆炸")
	assert_eq(_entities(TNT).size(), 0, "实体销毁")
	assert_eq(blasts.size(), 1, "爆炸恰一次")
	assert_almost_eq(float(blasts[0][1]), 4.0, 0.001, "爆炸威力 4")
	assert_true(_air(_b(0, -1, 0)), "弹坑：TNT 下面的平台方块被炸掉")
	assert_eq(_id(_b(9, 0, 0)), STONE, "9 格外的石头还在")
	assert_eq(_id(_b(0, -1, 24)), STONE, "远处的平台还在")
	assert_true(_p.health > 0.0, "玩家站在远处没有生命危险")
