extends GutTest

const VANILLA := "res://packs/vanilla"
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Farm := preload("res://mc_engine/internal/farming_bed.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

var _player: McPlayer = null
var _hook_h: int = -1

func before_each() -> void:
	_hook_h = -1
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	if _hook_h > 0 and Mc.hooks != null:
		Mc.hooks.reset(_hook_h)
		_hook_h = -1
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	_WorldReset.reset_all(self, true)

func _simple_world() -> McPlayer:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.teleport(Vector3(4.5, 0, 4.5))
	Mc.world._set_spawn_point(Vector3(4.5, 0, 4.5))
	return _player

func _load_player() -> McPlayer:
	var p := _simple_world()
	for id: StringName in [&"minecraft:apple", &"minecraft:bread", &"minecraft:porkchop",
			&"minecraft:beef", &"minecraft:cooked_porkchop"]:
		p.inventory.add(Mc.items.stack(id, 1))
	p.add_xp(27)
	return p

func _counts() -> Dictionary:
	var items := 0
	var item_cnt := 0
	var orbs := 0
	var orb_val := 0
	for e in Mc.entities.all():
		if e.def == null:
			continue
		if e.def.kind == &"item":
			items += 1
			item_cnt += int((e.data.get("stack", {}) as Dictionary).get("count", 0))
		elif e.def.kind == &"xp_orb":
			orbs += 1
			orb_val = int(e.data.get("value", 0))
	return {"items": items, "item_cnt": item_cnt, "orbs": orbs, "orb_val": orb_val}

func _inv_empty(p: McPlayer) -> bool:
	for i in range(p.inventory.size):
		if not p.inventory.get_slot(i).is_empty():
			return false
	return true

func _start_world(opts: Dictionary) -> bool:
	return await Mc.game.start_world(opts)

func _frames(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func test_death_drops_xp_screen() -> void:
	var p := _load_player()
	assert_eq(p.xp_level, 3, "前置：等级 3")
	var died_n := {"n": 0}
	p.died.connect(func(_pl) -> void: died_n["n"] += 1)
	var ev_n := {"n": 0}
	Mc.events.on(&"player_died", func(_pl) -> void: ev_n["n"] += 1)
	assert_true(p.damage(50.0, {"kind": &"fall"}), "致命伤实际受伤")
	assert_eq(died_n["n"], 1, "died 恰 1 次")
	assert_eq(ev_n["n"], 1, "player_died 恰 1 次")
	assert_true(bool(p.get("_dead")), "_dead 置真")
	assert_true(not Mc.hud._stack.is_empty() and Mc.hud._stack.back().screen_id == &"death",
		"HUD 栈顶 screen_id == death")
	assert_true(Mc.hud._blocked, "death 屏阻断输入")
	assert_false(p.damage(5.0, {"kind": &"attack"}), "死亡后再 damage 回 false")
	var c := _counts()
	assert_eq(int(c["items"]), 5, "掉 5 个 mc:item")
	assert_eq(int(c["item_cnt"]), 5, "count 合计 5（各 1）")
	assert_eq(int(c["orbs"]), 1, "恰 1 个 mc:xp_orb")
	assert_eq(int(c["orb_val"]), 21, "XP 球 value 21 = min(7×3, 100)")
	assert_true(_inv_empty(p), "背包全空")
	assert_eq(p.xp_level, 0, "等级归 0")

func test_respawn_full_reset_and_button() -> void:
	var p := _load_player()
	var sp: Vector3 = Mc.world.spawn_point
	p.damage(50.0, {"kind": &"fall"})
	var rsp_n := {"n": 0}
	p.respawned.connect(func(_pl) -> void: rsp_n["n"] += 1)
	var ev_n := {"n": 0}
	Mc.events.on(&"player_respawned", func(_pl) -> void: ev_n["n"] += 1)
	p.request_respawn()
	assert_false(bool(p.get("_dead")), "_dead 复位")
	assert_eq(p.global_position, sp, "位置 = 世界出生点")
	assert_eq(p.health, 20.0, "满血 20")
	assert_eq(p.hunger, 20, "满饥饿 20")
	assert_eq(p.saturation, 5.0, "饱和 5（respawn_saturation）")
	assert_eq(int(p.air), 300, "air 300（air_max_ticks）")
	assert_true(Mc.hud._stack.is_empty(), "death 屏已关（栈空）")
	assert_false(Mc.hud._blocked, "_blocked 复位")
	assert_eq(rsp_n["n"], 1, "respawned 恰 1 次")
	assert_eq(ev_n["n"], 1, "player_respawned 恰 1 次")
	p.damage(50.0, {"kind": &"fall"})
	assert_true(bool(p.get("_dead")), "前置：再死")
	var screen: Control = Mc.hud._stack.back()
	assert_true(screen != null and screen.screen_id == &"death", "death 屏在栈顶")
	screen.get_node("BtnRespawn").emit_signal("pressed")
	assert_false(bool(p.get("_dead")), "按钮复活同效")
	assert_eq(p.global_position, Mc.world.spawn_point, "按钮复活位置 = 出生点")

func test_death_penalty_hook_override() -> void:
	var p := _load_player()
	_hook_h = Mc.hooks.set_hook(&"death_penalty",
		func(_pl) -> Dictionary: return {"drop_inventory": false, "xp": 0.0})
	p.damage(50.0, {"kind": &"fall"})
	var c := _counts()
	assert_eq(int(c["items"]), 0, "不掉落")
	assert_eq(int(c["orbs"]), 0, "不出 XP 球")
	assert_eq(p.xp_level, 3, "等级保留")

func test_death_screen_shows_cause_and_clears_on_respawn() -> void:
	var p := _simple_world()
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(5.5, 0.0, 4.5))
	assert_not_null(z, "僵尸已生成")
	assert_true(p.damage(1.0, {"kind": &"fall"}), "前置：非致命摔伤")
	assert_true(p.damage(50.0, {"kind": &"attack", "attacker": z}), "致死一击：僵尸近战")
	var cause: Dictionary = p.get_meta(&"death_cause", {})
	assert_eq(cause.get("kind"), &"attack", "死因 kind = 致死一击的类型")
	assert_eq(cause.get("attacker_id"), &"minecraft:zombie", "attacker_id = 僵尸")
	assert_eq(cause.get("projectile"), false, "projectile = false")
	var screen: Control = Mc.hud._stack.back()
	var lbl: Label = screen.get_node("Cause")
	assert_true(lbl.visible, "死亡屏显示死因行")
	assert_eq(lbl.text, "你被僵尸杀死了", "第二人称死因")
	p.request_respawn()
	assert_false(p.has_meta(&"death_cause"), "重生后死因快照清除")

func test_death_message_table_is_second_person() -> void:
	var p := _simple_world()
	var cb := Mc.hooks.get_hook(&"death_message")
	assert_true(cb.is_valid(), "vanilla 注册 death_message 钩子")
	if not cb.is_valid():
		return
	var cases: Array = [
		[{"kind": &"fall"}, "你从高处摔了下来"],
		[{"kind": &"drowning"}, "你淹死了"],
		[{"kind": &"starvation"}, "你饿死了"],
		[{"kind": &"lava"}, "你掉进岩浆里烧死了"],
		[{"kind": &"on_fire"}, "你被烧死了"],
		[{"kind": &"in_wall"}, "你被方块卡住憋死了"],
		[{"kind": &"void"}, "你掉进了虚空"],
		[{"kind": &"cactus"}, "你被仙人掌扎死了"],
		[{"kind": &"freeze"}, "你被冻死了"],
		[{"kind": &"lightning"}, "你被闪电劈死了"],
		[{"kind": &"magic"}, "你被魔法杀死了"],
		[{"kind": &"mystery"}, "你倒下了"],
		[{"kind": &"attack", "attacker_id": &"minecraft:zombie", "projectile": false}, "你被僵尸杀死了"],
		[{"kind": &"mob_attack", "attacker_id": &"minecraft:goat", "projectile": false}, "你被山羊撞死了"],
		[{"kind": &"attack", "attacker_id": &"minecraft:skeleton", "projectile": true}, "你被骷髅射死了"],
		[{"kind": &"attack", "attacker_id": &"minecraft:llama", "projectile": true}, "你被羊驼的唾沫喷死了"],
		[{"kind": &"attack", "attacker_id": &"minecraft:witch", "projectile": true}, "你被女巫的魔法药水砸死了"],
		[{"kind": &"attack", "attacker_id": &"minecraft:bee", "projectile": false}, "你被蜜蜂蜇死了"],
		[{"kind": &"attack", "attacker_id": &"minecraft:pufferfish", "projectile": false}, "你被河豚刺死了"],
		[{"kind": &"attack", "attacker_id": &"", "projectile": true}, "你被射死了"],
		[{"kind": &"attack", "attacker_id": &"", "projectile": false}, "你被杀死了"],
		[{"kind": &"explosion", "attacker_id": &"minecraft:creeper", "projectile": false}, "你被苦力怕炸死了"],
		[{"kind": &"explosion", "attacker_id": &"minecraft:tnt", "projectile": false}, "你被TNT炸死了"],
		[{"kind": &"explosion", "attacker_id": &"", "projectile": false}, "你被炸死了"],
		[{}, ""],
	]
	for c: Array in cases:
		var got: String = String(cb.call(p, c[0]))
		assert_eq(got, c[1], "死因 %s → %s" % [str(c[0]), c[1]])
	assert_true(Mc.packs.unload(&"vanilla"), "卸 vanilla")
	assert_false(Mc.hooks.get_hook(&"death_message").is_valid(), "卸包后死因钩子撤回")

func _wait_ticks(n: int) -> void:
	var t0: int = Mc.clock.tick_count
	while Mc.clock.tick_count == t0:
		await get_tree().physics_frame
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _drops() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if e.def != null and (e.def.kind == &"item" or e.def.kind == &"xp_orb"):
			out.append(e)
	return out

func _box_settled(a: Vector3i, b: Vector3i) -> bool:
	var ca: Vector2i = _chunk_of(Vector3(a))
	var cb: Vector2i = _chunk_of(Vector3(b))
	for cx in range(ca.x, cb.x + 1):
		for cz in range(ca.y, cb.y + 1):
			if not _mesh_settled(Vector2i(cx, cz)):
				return false
	return true

func test_dead_player_picks_up_nothing_until_respawn() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	assert_true(p != null and is_instance_valid(p), "玩家是 Mc.game.player")
	var ids: Array[StringName] = [&"minecraft:apple", &"minecraft:bread", &"minecraft:porkchop",
		&"minecraft:beef", &"minecraft:cooked_porkchop"]
	for id: StringName in ids:
		p.inventory.add(Mc.items.stack(id, 1))
	p.add_xp(27)
	assert_eq(p.xp_level, 3, "前置：等级 3")
	var spawn: Vector3 = Mc.world.spawn_point
	var base: Vector3i = _Topo.floor_pos(spawn)
	Mc.world.fill(base + Vector3i(4, -1, -2), Vector3i(5, 1, 5), Mc.blocks.state(&"minecraft:stone"))
	Mc.world.fill(base + Vector3i(4, 0, -2), Vector3i(5, 4, 5), McBlockState.new())
	var built: bool = await _wait_until(func() -> bool:
		return _box_settled(base + Vector3i(4, 0, -2), base + Vector3i(8, 0, 2)), 1800)
	assert_true(built, "前置：平台与上方清空后的网格已重建")
	p.teleport(spawn + Vector3(6.0, 0.0, 0.0))
	await _wait_ticks(2)
	assert_true(p.is_on_floor(), "前置：站在 6 格外的平台上")
	assert_false(bool(p.get("_dead")), "前置：仍存活")
	assert_eq(p.health, 20.0, "前置：满血")
	var death_at: Vector3 = p.global_position
	assert_gt(death_at.distance_to(spawn), 3.0, "前置：死亡点离出生点足够远")
	var picked := {"n": 0}
	Mc.events.on(&"item_picked_up", func(_pl, _st) -> void: picked["n"] += 1)
	_kill(p, "真实玩家")
	var dropped := _drops()
	assert_eq(dropped.size(), 6, "死亡当刻：掉落 5 件物品与 1 个经验球")
	assert_true(_inv_empty(p), "死亡当刻：背包已清空")
	assert_eq(p.xp_level, 0, "死亡当刻：等级归 0")
	await _wait_ticks(20)
	assert_true(bool(p.get("_dead")), "推进 20 刻：仍未重生")
	assert_true(_inv_empty(p), "推进 20 刻：背包仍空")
	assert_eq(p.xp_level, 0, "推进 20 刻：经验等级仍为 0")
	assert_eq(p.xp_points, 0, "推进 20 刻：经验点数仍为 0")
	assert_eq(picked["n"], 0, "推进 20 刻：没有发生任何拾取")
	var left := _drops()
	assert_eq(left.size(), 6, "推进 20 刻：5 件物品与 1 个经验球都还在")
	var orb_val := 0
	for e in dropped:
		assert_true(is_instance_valid(e), "掉落物仍在：" + str(e))
		if not is_instance_valid(e):
			continue
		assert_lt(e.global_position.distance_to(death_at), 4.0, "掉落物仍在死亡位置附近")
		if e.def.kind == &"xp_orb":
			orb_val = int(e.data.get("value", 0))
	assert_eq(orb_val, 21, "经验球仍带 21 点经验")
	p.request_respawn()
	assert_false(bool(p.get("_dead")), "已重生")
	assert_eq(p.global_position, spawn, "重生在出生点")
	await _wait_ticks(5)
	assert_eq(_drops().size(), 6, "重生后站在出生点：离死亡位置远，什么也不拾取")
	assert_true(_inv_empty(p), "重生后站在出生点：背包仍空")
	assert_eq(p.xp_level, 0, "重生后站在出生点：等级仍为 0")
	p.teleport(death_at)
	await _wait_ticks(5)
	assert_eq(_drops().size(), 0, "重生后走近死亡位置：掉落物与经验球全部拾取")
	assert_eq(picked["n"], 5, "走近死亡位置：5 次物品拾取事件")
	for id: StringName in ids:
		assert_eq(p.inventory.count_of(id), 1, "走近后拾回：" + String(id))
	assert_eq(p.xp_level, 2, "走近后经验回账：21 点升到 2 级")
	assert_eq(p.xp_points, 5, "走近后经验回账：余 5 点")

func test_keep_inventory_death_keeps_items_and_drops_nothing() -> void:
	_hook_h = FX.push_rules({"keep_inventory": true})
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var ids: Array[StringName] = [&"minecraft:apple", &"minecraft:bread", &"minecraft:porkchop",
		&"minecraft:beef", &"minecraft:cooked_porkchop"]
	for id: StringName in ids:
		p.inventory.add(Mc.items.stack(id, 1))
	_kill(p, "keepInventory")
	var item_drops := 0
	for e in _drops():
		if e.def.kind == &"item":
			item_drops += 1
	assert_eq(item_drops, 0, "keepInventory：死亡不掉物品")
	for id: StringName in ids:
		assert_eq(p.inventory.count_of(id), 1, "keepInventory：死亡当刻背包原样：" + String(id))
	await _wait_ticks(20)
	assert_true(bool(p.get("_dead")), "推进 20 刻：仍未重生")
	for id: StringName in ids:
		assert_eq(p.inventory.count_of(id), 1, "推进 20 刻：背包仍在：" + String(id))
	p.request_respawn()
	await _wait_ticks(2)
	assert_false(bool(p.get("_dead")), "已重生")
	for id: StringName in ids:
		assert_eq(p.inventory.count_of(id), 1, "重生后：背包仍在：" + String(id))

func test_death_mid_draw_fires_no_arrow_on_respawn() -> void:
	_hook_h = FX.push_rules({"keep_inventory": true})
	var p := _simple_world()
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bow", 1))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 3))
	p.selected_slot = 0
	Input.action_press(&"mc_use")
	await _frames(10)
	_kill(p, "拉弓中")
	Input.action_release(&"mc_use")
	await _frames(2)
	p.request_respawn()
	await _frames(4)
	var arrows := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"minecraft:arrow":
			arrows += 1
	assert_eq(arrows, 0, "重生后不凭空射箭")
	assert_eq(p.inventory.get_slot(1).count, 3, "箭未消耗")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 0, "弓未磨损")

func test_death_while_riding_releases_mount() -> void:
	var p := _simple_world()
	var horse: McEntity = Mc.entities.spawn(&"minecraft:horse", Vector3(4.5, 0.1, 6.5))
	assert_true(horse != null and p.mount(horse), "上马前置")
	_kill(p, "骑乘中")
	assert_false(is_instance_valid(horse.data.get("rider")), "死亡当刻即离开坐骑")
	p.request_respawn()
	await _frames(3)
	assert_eq(p.vehicle, null, "重生后不在坐骑上")
	assert_false(is_instance_valid(horse.data.get("rider")), "坐骑不再牵着玩家")
	assert_lt(p.global_position.distance_to(Mc.world.spawn_point), 0.5, "重生后停在出生点，不被坐骑吸回")

func test_player_killed_mid_tick_picks_up_nothing_later_in_same_tick() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	Mc.entities.spawn(&"mc:item", p.global_position + Vector3(20.0, 0.0, 0.0),
		{"stack": {"item_id": &"minecraft:stick", "count": 1, "data": {}}})
	var kill := func(_n: int) -> void:
		if not bool(p.get("_dead")):
			p.damage(1000.0, {"kind": &"void"})
	Mc.clock.tick.connect(kill, CONNECT_ONE_SHOT)
	var orb: McEntity = Mc.entities.spawn(&"mc:xp_orb", p.global_position + Vector3(0.0, 0.5, 0.0),
		{"value": 7})
	await _wait_ticks(2)
	assert_true(bool(p.get("_dead")), "同一刻里被打死")
	assert_eq(p.xp_level, 0, "同一刻里晚一步处理的经验球没被吸回")
	assert_true(is_instance_valid(orb), "经验球仍在")
	assert_eq(p.xp_level, 0, "再过一刻：经验仍没回账")
	p.request_respawn()
	await _wait_ticks(2)
	assert_eq(p.xp_level, 1, "重生后站在原处：经验球照常拾取")
	assert_false(is_instance_valid(orb), "经验球已拾取")

func test_spawn_point_save_roundtrip() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 3, "ready_radius": 3, "save_slot": 1})
	assert_true(ok, "start_world 前置")
	var p0: Vector3 = Mc.world.spawn_point + Vector3(1.5, 0, 0.5)
	Mc.world._set_spawn_point(p0)
	await Mc.save.save(1)
	await Mc.game.end_world(false)
	ok = await _start_world({"save_slot": 1})
	assert_true(ok, "读档 start_world")
	assert_eq(Mc.world.spawn_point, p0, "出生点随存档恢复")

func test_creative_mode() -> void:
	if not InputMap.has_action(&"mc_sprint"):
		var key := InputEventKey.new()
		var bindings: Array[InputEvent] = [key]
		Mc.input.register_action(&"sprint", bindings)
	var ok: bool = await _start_world({"seed": 1, "view_radius": 3, "game_mode": &"creative"})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	assert_true(p != null, "玩家已生成")
	assert_eq(StringName(String(p.get("_game_mode"))), &"creative", "_game_mode 落地")
	assert_false(p.damage(50.0, {"kind": &"fall"}), "creative damage 回 false")
	assert_eq(p.health, 20.0, "不受伤")
	p.hunger = 20
	Input.action_press(&"mc_sprint")
	for i in range(1000):
		p._pre_move()
		p._gameplay_tick()
	Input.action_release(&"mc_sprint")
	assert_eq(p.hunger, 20, "疾跑千刻饥饿不变")
	assert_eq(p.exhaustion, 0.0, "疾跑千刻疲劳不变")
	assert_eq(p.health, 20.0, "千刻生命不变")

func test_respawn_waits_for_spawn_chunk_and_stays_safe() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	var spawn_c: Vector2i = Mc.world.chunk_of(
		Vector3i(int(floor(spawn.x)), int(floor(spawn.y)), int(floor(spawn.z))))
	assert_true(Mc.world.is_loaded(spawn_c), "前置：出生区块已加载")
	var far: Vector3 = spawn + Vector3(512.0, 0.0, 0.0)
	p.set_physics_process(false)
	p.teleport(far)
	Mc.world.stream_around(far, 2)
	assert_true(await Mc.world.ready_at(far), "远区 ready_at")
	Mc.world._drop_column(spawn_c)
	assert_false(Mc.world.is_loaded(spawn_c), "前置：出生区块已卸载")
	p.damage(1000.0, {"kind": &"fall"})
	assert_true(bool(p.get("_dead")), "远区死亡")
	p.request_respawn()
	assert_eq(p.global_position, spawn, "重生传送到出生点")
	assert_true(bool(p.get("_respawn_hold")), "出生区块未就绪时冻结")
	p.set_physics_process(true)
	var released := false
	for i in range(1200):
		await get_tree().physics_frame
		if not bool(p.get("_respawn_hold")):
			released = true
			break
	assert_true(released, "出生区块就绪后解除冻结")
	for i in range(30):
		await get_tree().physics_frame
	assert_false(bool(p.get("_dead")), "重生后不再死亡")
	assert_eq(p.health, 20.0, "重生后满血")
	assert_true(p.global_position.y >= spawn.y - 1.0, "重生后未跌入地形")

func test_follow_streaming() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 4, "ready_radius": 4})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var from: Vector3 = Mc.world.spawn_point
	var near := from + Vector3(17, 0, 0)
	p.teleport(near)
	Mc.game.set("_has_last_chunk", false)
	assert_true(await Mc.world.ready_at(near), "新区块 ready_at（超时保护由 ready_at 内置）")
	assert_true(Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(int(near.x), 0, int(near.z)))),
		"+17 格新 chunk 已加载")
	var far := from + Vector3(112, 0, 0)
	p.teleport(far)
	Mc.game.set("_has_last_chunk", false)
	assert_true(await Mc.world.ready_at(far), "远区块 ready_at")
	var far_c: Vector2i = Mc.world.chunk_of(Vector3i(int(far.x), 0, int(far.z)))
	p.teleport(from)
	Mc.game.set("_has_last_chunk", false)
	var done := false
	for i in range(240):
		await get_tree().process_frame
		if not Mc.world.is_loaded(far_c):
			done = true
			break
		var q: Dictionary = Mc.game._streamer._sched._queued
		for k: String in q.keys():
			if k.begins_with("unload:"):
				done = true
				break
		if done:
			break
	assert_true(done, "远区块卸载（已卸 / 入队列）")

func _wait_until(cond: Callable, max_frames: int) -> bool:
	for i in range(max_frames):
		if bool(cond.call()):
			return true
		await get_tree().process_frame
	return bool(cond.call())

func _chunk_of(pos: Vector3) -> Vector2i:
	return Mc.world.chunk_of(_Topo.floor_pos(pos))

func _enter_layer(p: McPlayer, layer: StringName) -> void:
	p.set_physics_process(false)
	assert_true(Mc.world.switch_layer(layer), "切到 %s" % String(layer))
	var loaded: bool = await _wait_until(func() -> bool:
		return Mc.world.is_loaded(_chunk_of(p.global_position)), 1800)
	assert_true(loaded, "%s：玩家所在区块已加载" % String(layer))

func _kill(p: McPlayer, label: String) -> void:
	assert_true(p.damage(1000.0, {"kind": &"void"}), label + "：致死")
	assert_true(bool(p.get("_dead")), label + "：已死亡")

func _mesh_settled(c: Vector2i) -> bool:
	var prefix := "mesh:%d,%d," % [c.x, c.y]
	for k: String in Mc.game._scheduler._queued.keys():
		if String(k).begins_with(prefix):
			return false
	for task: Dictionary in Mc.game._streamer._mesh_tasks:
		if (task["c"] as Vector2i) == c:
			return false
	return true

func _bind_bed(p: McPlayer, at: Vector3i) -> void:
	var ready: bool = await Mc.world.ready_at(Vector3(at))
	assert_true(ready, "床位所在区块 READY")
	var planks: McBlockState = Mc.blocks.state(&"minecraft:oak_planks")
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			Mc.world.edit(at + Vector3i(dx, 0, dz), planks, &"player_place")
			Mc.world.edit(at + Vector3i(dx, 4, dz), planks, &"player_place")
			for dy in range(1, 4):
				var wall: bool = absi(dx) == 2 or absi(dz) == 2
				Mc.world.edit(at + Vector3i(dx, dy, dz), planks if wall else McBlockState.new())
	var c: Vector2i = _chunk_of(Vector3(at))
	var settled: bool = await _wait_until(func() -> bool:
		return _mesh_settled(c), 1800)
	assert_true(settled, "小屋所在区块的网格已重建（碰撞体随之更新）")
	_Farm.try_sleep(p, at)
	assert_true(p.has_meta(&"bed_pos"), "床已绑定")

func _respawn_settled(p: McPlayer, want: Vector3, layer: StringName, label: String,
		hold_first: bool, trigger: Callable = Callable()) -> void:
	if trigger.is_valid():
		await trigger.call()
	else:
		p.request_respawn()
	assert_eq(Mc.world.current_layer(), layer, label + "：重生后所在层")
	assert_eq(p.global_position, want, label + "：重生位置")
	var streamer = Mc.game._streamer
	if streamer != null:
		assert_eq(streamer.get("_center"), _chunk_of(want),
			label + "：重生一返回，流式中心已在目标区块上")
	if hold_first:
		assert_true(bool(p.get("_respawn_hold")), label + "：切层后目标区块未就绪，先冻结")
	else:
		assert_false(bool(p.get("_respawn_hold")), label + "：目标区块本就绪，不冻结")
	p.set_physics_process(true)
	var released: bool = await _wait_until(func() -> bool:
		return not bool(p.get("_respawn_hold")), 1800)
	assert_true(released, label + "：冻结已解除")
	var col = Mc.world._column_at(_chunk_of(want))
	assert_true(col != null and col.state >= ColumnScript._READY,
		label + "：解除冻结时目标区块已就绪，不会踩空")
	await _frames(40)
	assert_false(bool(p.get("_dead")), label + "：40 帧后仍存活")
	assert_eq(p.health, 20.0, label + "：满血")
	assert_true(p.global_position.y >= want.y - 1.0, label + "：没有跌落 %s" % str(p.global_position))
	assert_eq(Mc.world.current_layer(), layer, label + "：所在层没变")

func test_respawn_from_nether_without_bed_goes_to_root_spawn() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	await _enter_layer(p, &"nether")
	var death_at: Vector3 = spawn + Vector3(48.0, 0.0, 0.0)
	p.teleport(death_at)
	var loaded: bool = await _wait_until(func() -> bool:
		return Mc.world.is_loaded(_chunk_of(death_at)), 1800)
	assert_true(loaded, "下界：死亡点所在区块已加载")
	assert_ne(_chunk_of(death_at), _chunk_of(spawn), "前置：死亡点与出生点不同区块")
	assert_eq(Mc.game._streamer.get("_center"), _chunk_of(death_at), "前置：流式中心在死亡点")
	_kill(p, "下界")
	await _respawn_settled(p, spawn, &"overworld", "下界无床死亡", true)

func test_respawn_from_end_without_bed_goes_to_root_spawn() -> void:
	_hook_h = FX.push_rules({"bosses": {}})
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	await _enter_layer(p, &"the_end")
	_kill(p, "末地")
	await _respawn_settled(p, spawn, &"overworld", "末地无床死亡", true)

func test_respawn_with_bed_in_nether_stays_on_bed() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	await _enter_layer(p, &"nether")
	var at: Vector3i = _Topo.floor_pos(p.global_position)
	await _bind_bed(p, at)
	_kill(p, "下界有床")
	await _respawn_settled(p, Vector3(at) + Vector3(0.5, 1.0, 0.5), &"nether", "下界的床", false)

func test_respawn_with_bed_in_overworld_returns_from_nether() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var at: Vector3i = _Topo.floor_pos(Mc.world.spawn_point) + Vector3i(3, 0, 0)
	await _bind_bed(p, at)
	await _enter_layer(p, &"nether")
	_kill(p, "床在主世界、死在下界")
	await _respawn_settled(p, Vector3(at) + Vector3(0.5, 1.0, 0.5), &"overworld", "回主世界的床", true)

func _respawn_inside_scheduler_job(p: McPlayer) -> void:
	var sched = Mc.game._scheduler
	var ran := {"ok": false}
	sched.push(sched._LANE_EDIT, "test:respawn_inside_scheduler_job", func() -> void:
		p.request_respawn()
		ran["ok"] = true)
	var done: bool = await _wait_until(func() -> bool:
		return bool(ran["ok"]), 120)
	assert_true(done, "调度器作业已执行重生请求")

func test_respawn_cross_layer_requested_inside_scheduler_job_waits_for_relayer() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	await _enter_layer(p, &"nether")
	_kill(p, "调度器作业里请求重生")
	await _respawn_settled(p, spawn, &"overworld", "调度器作业里的重生", true,
		_respawn_inside_scheduler_job.bind(p))

func test_respawn_after_bed_removed_in_nether_goes_to_root_spawn() -> void:
	_hook_h = FX.push_rules({"bosses": {}})
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	await _enter_layer(p, &"nether")
	var at: Vector3i = _Topo.floor_pos(p.global_position)
	await _bind_bed(p, at)
	assert_true(Mc.world.edit(at, McBlockState.new(), &"player_break"), "拆床")
	await _enter_layer(p, &"the_end")
	_kill(p, "床已拆、死在末地")
	await _respawn_settled(p, spawn, &"overworld", "床已不在", true)

func test_respawn_wait_survives_dying_again() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	var spawn_c: Vector2i = _chunk_of(spawn)
	p.set_physics_process(false)
	var far: Vector3 = spawn + Vector3(512.0, 0.0, 0.0)
	p.teleport(far)
	Mc.world.stream_around(far, 2)
	assert_true(await Mc.world.ready_at(far), "远区 ready_at")
	Mc.world._drop_column(spawn_c)
	assert_false(Mc.world.is_loaded(spawn_c), "前置：出生区块已卸载")
	_kill(p, "远区")
	p.request_respawn()
	assert_true(bool(p.get("_respawn_hold")), "出生区块未就绪时冻结")
	_kill(p, "等待期间")
	p.request_respawn()
	assert_true(bool(p.get("_respawn_hold")), "再次重生：仍在等出生区块")
	p.set_physics_process(true)
	var released: bool = await _wait_until(func() -> bool:
		return not bool(p.get("_respawn_hold")), 1800)
	assert_true(released, "冻结最终解除")
	await _frames(30)
	assert_false(bool(p.get("_dead")), "最终存活")
	assert_eq(p.health, 20.0, "满血")
	assert_true(p.global_position.y >= spawn.y - 1.0, "未跌入地形")

func test_respawn_wait_ends_with_world() -> void:
	var p := _simple_world()
	var spawn: Vector3 = Mc.world.spawn_point
	Mc.world._drop_column(Vector2i.ZERO)
	assert_false(Mc.world.is_loaded(Vector2i.ZERO), "前置：出生区块已卸载")
	_kill(p, "出生区块未加载")
	p.request_respawn()
	assert_true(bool(p.get("_respawn_hold")), "出生区块未就绪时冻结")
	Mc.world._end()
	Mc.events.emit(&"world_ended", [])
	assert_false(bool(p.get("_respawn_hold")), "世界结束解除冻结，不留在冻结态")
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._begin(1, spawn)
	Mc.world._put_column(Vector2i.ZERO, col)
	_kill(p, "新世界")
	p.request_respawn()
	assert_false(bool(p.get("_respawn_hold")), "新世界里出生区块已加载：不冻结")
	assert_eq(p.global_position, spawn, "新世界里照常重生")

func _put_ready_column(c: Vector2i) -> void:
	var col := ColumnScript.new(c.x, c.y)
	col.state = ColumnScript._READY
	Mc.world._put_column(c, col)
	Mc.world._notify_ready(c)

func test_respawn_wait_stale_target_does_not_release_hold() -> void:
	var p := _simple_world()
	Mc.world._drop_column(Vector2i.ZERO)
	assert_false(Mc.world.is_loaded(Vector2i.ZERO), "前置：出生区块已卸载")
	_kill(p, "出生区块未加载")
	p.request_respawn()
	assert_true(bool(p.get("_respawn_hold")), "出生区块未就绪时冻结")
	for i in range(2):
		await get_tree().process_frame
	_kill(p, "等待期间")
	var bed := Vector3i(-6, -1, 0)
	Mc.world.set_block_data(bed, {"spawn_override": true})
	p.set_meta(&"bed_pos", bed)
	p.request_respawn()
	assert_eq(p.global_position, Vector3(bed) + Vector3(0.5, 1.0, 0.5), "等待期间再死：重生点换成床")
	assert_true(bool(p.get("_respawn_hold")), "床所在区块未就绪，仍在冻结")
	_put_ready_column(Vector2i.ZERO)
	for i in range(3):
		await get_tree().process_frame
	assert_true(bool(p.get("_respawn_hold")), "旧目标就绪不得提前解除对新目标的冻结")
	_put_ready_column(Vector2i(-1, 0))
	var released := false
	for i in range(6):
		await get_tree().process_frame
		if not bool(p.get("_respawn_hold")):
			released = true
			break
	assert_true(released, "新目标就绪后解除冻结")
	await _frames(30)
	assert_false(bool(p.get("_dead")), "最终存活，没有软锁")
	assert_eq(p.health, 20.0, "满血")
	assert_lt(p.global_position.distance_to(Vector3(bed) + Vector3(0.5, 1.0, 0.5)), 1.0, "就地在床边落稳")

func test_respawn_wait_keeps_hold_while_target_loaded_but_unready() -> void:
	var p := _simple_world()
	var spawn: Vector3 = Mc.world.spawn_point
	Mc.world._drop_column(Vector2i.ZERO)
	_kill(p, "出生区块未加载")
	p.request_respawn()
	assert_true(bool(p.get("_respawn_hold")), "出生区块未就绪时冻结")
	for i in range(2):
		await get_tree().process_frame
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	assert_true(Mc.world.is_loaded(Vector2i.ZERO), "前置：出生区块已加载但未就绪")
	_kill(p, "等待期间")
	p.request_respawn()
	assert_true(bool(p.get("_respawn_hold")), "目标区块已加载但未就绪：再次重生仍冻结")
	_put_ready_column(Vector2i.ZERO)
	var released := false
	for i in range(6):
		await get_tree().process_frame
		if not bool(p.get("_respawn_hold")):
			released = true
			break
	assert_true(released, "目标区块就绪后解除冻结")
	await _frames(30)
	assert_false(bool(p.get("_dead")), "最终存活，没有软锁")
	assert_eq(p.health, 20.0, "满血")
	assert_lt(p.global_position.distance_to(spawn), 1.0, "就地在出生点落稳")

func test_bed_layer_roundtrips_through_save() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	await _enter_layer(p, &"nether")
	await _bind_bed(p, _Topo.floor_pos(p.global_position))
	var back: Variant = JSON.parse_string(JSON.stringify(p._save_dict()))
	assert_true(back is Dictionary, "存档 JSON 往返成功")
	if not (back is Dictionary):
		return
	assert_eq(String((back as Dictionary).get("bed_layer", "")), "nether", "存档带床位所在层")
	var q := McPlayer.new()
	add_child_autofree(q)
	q._load_dict(back as Dictionary)
	assert_true(q.has_meta(&"bed_pos"), "床位恢复")
	assert_eq(StringName(String(q.get_meta(&"bed_layer", ""))), &"nether", "床位所在层恢复")
	var legacy := McPlayer.new()
	add_child_autofree(legacy)
	legacy._load_dict({"pos": [1.0, 2.0, 3.0], "bed_pos": [7, 70, 9]})
	assert_true(legacy.has_meta(&"bed_pos"), "旧档床位恢复")
	assert_false(legacy.has_meta(&"bed_layer"), "旧档没有床位所在层")
